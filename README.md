# Cocot Precios — Sistema de Gestión de Listas de Precios

Sistema interno para gestión, importación y consulta de listas de precios Cocot.

## Stack

- **Frontend**: React 18 + Vite + TypeScript
- **Estilos**: Tailwind CSS
- **Backend**: Supabase (PostgreSQL + Auth + Storage + Edge Functions)
- **Seguridad**: RLS (Row Level Security) por rol de usuario
- **Importación**: SheetJS (browser) para `.xls` / `.xlsx`

---

## Setup inicial

### 1. Clonar e instalar

```bash
npm install
cp .env.example .env.local
# Completar VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY en .env.local
```

### 2. Ejecutar migraciones en Supabase

En el **SQL Editor** de Supabase, ejecutar en orden:

```
supabase/migrations/001_schema_inicial.sql
supabase/migrations/002_rls_policies.sql
supabase/migrations/003_funciones_negocio.sql
```

Verificar que:
- Las tablas `usuarios_perfil`, `listas_precio`, `articulos_precio` existen
- Las vistas `v_precios_vigentes` y `v_precios_catalogo_publico` existen
- Las funciones `get_user_rol()`, `buscar_precios()`, `comparar_listas()` existen

### 3. Crear usuario admin inicial

En Supabase → Authentication → Users → "Invite user":
- Email del admin
- En `raw_user_meta_data` agregar: `{"rol": "admin", "nombre": "Administrador"}`

O ejecutar en SQL:
```sql
-- Después de que el usuario se registre, cambiar su rol:
UPDATE usuarios_perfil
SET rol = 'admin'
WHERE email = 'tu-email@ejemplo.com';
```

### 4. Configurar Storage

En Supabase → Storage → crear bucket:
- Nombre: `producto-imagenes`
- Público: sí (las imágenes del catálogo son públicas)

### 5. Deploy de Edge Functions

```bash
# Instalar Supabase CLI
npm install -g supabase

# Login
supabase login

# Deploy
supabase functions deploy importar-lista
```

### 6. Correr en desarrollo

```bash
npm run dev
```

---

## Estructura del proyecto

```
cocot-precios/
├── supabase/
│   ├── migrations/
│   │   ├── 001_schema_inicial.sql     ← Tablas, índices, vistas, triggers
│   │   ├── 002_rls_policies.sql       ← RLS por rol de usuario
│   │   └── 003_funciones_negocio.sql  ← Comparativo, búsqueda, vigencia
│   └── functions/
│       └── importar-lista/
│           └── index.ts               ← Edge Function de importación
│
└── src/
    ├── types/
    │   ├── index.ts                   ← Tipos base sincronizados con Postgres
    │   └── importador.ts              ← Tipos del pipeline de importación
    ├── lib/
    │   ├── supabase.ts                ← Cliente Supabase
    │   ├── importador/
    │   │   ├── parsers.ts             ← Parseo de precios y códigos
    │   │   ├── detector.ts            ← Detección de columnas y clasificación
    │   │   └── importadorExcel.ts     ← Motor principal de importación
    │   └── exportador/
    │       └── calculadoraMayorista.ts ← Lógica de precios mayorista
    ├── services/
    │   └── preciosService.ts          ← Todas las queries a Supabase
    ├── context/
    │   └── AuthContext.tsx            ← Auth + roles + Protected component
    ├── hooks/                         ← (próxima etapa)
    ├── pages/                         ← (próxima etapa)
    └── components/                    ← (próxima etapa)
```

---

## Roles de usuario

| Rol | Puede |
|-----|-------|
| `admin` | Todo: importar, modificar, ver costos, comparar, exportar, admin usuarios |
| `local_solo_lectura` | Ver precios vigentes, comparativos autorizados, exportar |
| `vendedora_catalogo` | Ver productos activos del catálogo con precio de venta |

---

## Pipeline de importación

```
Usuario selecciona archivo Excel
    ↓
importadorExcel.ts (browser, SheetJS)
    ↓ procesarArchivoExcel()
    ↓
detector.ts → detecta encabezados, rubros, filas vacías
parsers.ts  → normaliza códigos, parsea precios argentinos
    ↓
ResultadoImportacion → Vista previa en UI
    ↓ Admin confirma
resultadoAPayload() → PayloadImportarLista
    ↓
Edge Function /importar-lista
    ↓
INSERT listas_precio
INSERT articulos_precio (batches de 500)
marcar_historica_lista_anterior() (solo si tipo=normal)
INSERT log_importaciones
    ↓
RespuestaImportarLista { ok, lista_id, articulos_insertados }
```

---

## Formatos de código de artículo soportados

| Ejemplo | Tipo | Cómo se normaliza |
|---------|------|-------------------|
| `7` | Entero simple | `"7"` |
| `420.1` | Con punto decimal | `"420.1"` |
| `11812,3` | Con coma (PDF) | `"11812.3"` (coma → punto) |
| `5309.1` | Con punto | `"5309.1"` |
| `5600.3` | Variante pack | `"5600.3"` |

**Regla fundamental**: los códigos `420`, `420.1` y `420.10` son tres artículos distintos.
Nunca se convierten a número.

---

## Formatos de precio soportados

| Ejemplo | Origen | Resultado |
|---------|--------|-----------|
| `2619.05` | Float Excel | `2619.05` |
| `30857.159999999996` | Float Excel (imprecisión) | `30857.16` |
| `1.675,00` | PDF formato argentino | `1675.00` |
| `2x3950` | Sugerido pack | texto `"2x3950"`, número `3950` |
| `0` | Cero explícito | `0.00` |

---

## Próximas etapas

- **Etapa 4**: Consulta rápida UI, historial de listas, manejo de especiales
- **Etapa 5**: Comparativo de listas, exportación Excel, lista mayorista
- **Etapa 6**: Catálogo visual, imágenes, vendedoras, WhatsApp
