# Ándale MYPE

## Tu negocio, más fácil de llevar

Ándale MYPE es una aplicación pensada para ayudar a pequeños negocios a organizar su día a día desde un solo lugar. Facilita el control de productos, ventas, existencias, clientes y proveedores para que puedas tener más claridad sobre cómo marcha tu negocio.

## ¿Para qué sirve?

Con Ándale MYPE puedes:

- Organizar tu catálogo de productos y revisar tus existencias.
- Registrar ventas y consultar sus detalles.
- Llevar un registro de clientes, proveedores y movimientos del negocio.
- Revisar reportes para conocer mejor la actividad de tu negocio.
- Gestionar métodos de pago y recibir avisos relacionados con tu cuenta.
- Consultar opciones de respaldo de tu información.

Ándale MYPE busca que administrar un negocio sea más ordenado y práctico, para que puedas dedicar tu tiempo a atender a tus clientes y hacer crecer tus ventas.

## Titularidad

Ándale MYPE pertenece exclusivamente a **ARCANA CORP S.A.C.**

**RUC:** 20612123901

## Configuración local de Android

Antes de compilar, coloca en la raíz el archivo `google-services.json` de la aplicación Android `com.arcanacorp2.andalemype` descargado desde Firebase. Git lo excluye y EAS lo incluye desde el equipo que inicia la compilación. En CI, restaura el archivo antes de empaquetar el proyecto.

Mantén las variables locales en `.env.local` y configura las del perfil correspondiente en EAS. La clave privada de la cuenta de servicio de FCM V1 se gestiona en las credenciales de EAS. No la incluyas en el repositorio ni en el paquete de la app. Al añadir exclusiones a `.gitignore`, revisa también `.easignore`.
