# 🧭 Bitácora

App de viajes en grupo: cuenta regresiva al vuelo, itinerario, votaciones, equipaje y tareas, gastos compartidos con calculadora de deudas, cuotas con confirmación y un tema (colores + ícono) distinto para cada viaje.

**Stack:** Expo (SDK 58) · Manrope · Reanimated · react-native-svg · expo-linear-gradient · React Native · JavaScript puro · React Navigation (TabNavigator + Stack) · React Native Paper (tema claro/oscuro) · Firebase nativo con `@react-native-firebase` (Auth + Firestore + Storage) · EAS Build y EAS Update.

---

## Puesta en marcha

### 1. Instalar

```bash
npm install
```

### 2. Crear el proyecto de Firebase

1. En la [consola de Firebase](https://console.firebase.google.com) creá un proyecto.
2. **Configuración del proyecto → Tus apps → Agregar app → Android**, con el paquete `com.bitacora.app`. Descargá `google-services.json` y dejalo en la raíz, junto a `app.json`: de ahí sale la configuración.
3. **Authentication → Método de acceso:** habilitá **Correo electrónico/contraseña** y **Google**.
4. **Firestore Database → Crear base de datos.** Después, en la pestaña **Reglas**, pegá el contenido de `firestore.rules` y publicá. **Hay que volver a publicarlo cada vez que ese archivo cambia.**
5. **Storage → Comenzar** (requiere el plan Blaze). Después, en la pestaña **Reglas**, pegá el contenido de `storage.rules` y publicá. Las reglas consultan `memberIds` en Firestore: si la consola pide permiso para conectar los dos servicios, aceptalo.

### 3. Primer build (development build)

Desde la Etapa 3 la app usa Firebase nativo: **no anda en Expo Go**. El build se hace en la nube, con EAS.

1. Vinculá el proyecto a tu cuenta de Expo (una sola vez):
   ```bash
   npx eas-cli@latest login
   npx eas-cli@latest init
   npx eas-cli@latest update:configure     # agrega updates.url a app.json; dejá runtimeVersion como está
   ```
2. Si la carpeta todavía no es un repositorio de git, en PowerShell: `$env:EAS_NO_VCS=1` antes de cada comando de EAS.
3. Generá el build e instalalo en el celular con el link que muestra al terminar:
   ```bash
   npm run build:dev
   ```
4. Para desarrollar: `npm start` y abrí la app Bitácora (no Expo Go).

Hay que generar otro build cuando cambian las librerías nativas, los permisos, el ícono, los plugins de `app.json` o la versión de Expo.

- Para probar la lógica pura (`src/utils`): `npm test` (Node 24 o superior).

### 4. Google Sign-In

Conviene hacerlo antes del primer build, así alcanza con uno solo.

1. Creá la firma y copiá la huella **SHA-1**: `npx eas-cli@latest credentials --platform android` → development → Keystore. No la borres: con otra firma no se puede actualizar la app instalada.
2. En Firebase → **Configuración del proyecto → tu app Android → Agregar huella digital**, pegala.
3. En **Authentication → Método de acceso**, habilitá **Google**.
4. Recién ahí descargá `google-services.json`. El **ID de cliente web** es el `client_id` con `client_type: 3` de ese archivo: va en `GOOGLE_WEB_CLIENT_ID` (`src/config/firebaseConfig.js`).

### 5. Avisos (notificaciones push)

1. En Firebase → **Configuración del proyecto → Cuentas de servicio → Generar nueva clave privada**. Se descarga un `.json`: **es secreto**, no lo subas al repositorio (ya está en `.gitignore`).
2. En [expo.dev](https://expo.dev) → tu proyecto → **Credentials → Android → com.bitacora.app → FCM V1 service account key → Add a service account key** y subí ese archivo. Después podés borrarlo de la PC.
3. En la app: **Más → Ajustes → Avisos → Activar avisos** y **Probar un aviso**.

Los avisos los envía la app de quien hace el cambio, con el servicio de Expo. Si se carga un gasto sin señal y se cierra la app antes de recuperarla, el gasto se sincroniza igual, pero ese aviso puede no salir.

### 6. APK para el grupo y actualizaciones automáticas

```bash
npm run build:apk                               # APK para instalar (canal production)
npm run update:apk -- --message "Qué cambió"    # actualización sin reinstalar
```

- La actualización se baja al abrir la app y se usa en el siguiente inicio. Si termina de bajar con la app abierta, aparece "Hay una versión nueva · Reiniciar".
- Solo sirve para cambios de JavaScript y de imágenes. Con `runtimeVersion: fingerprint`, una actualización nunca llega a un APK incompatible: en ese caso hay que generar uno nuevo.

> **iOS:** por ahora es solo Android. Para iPhone hacen falta `GoogleService-Info.plist`, `useFrameworks: "dynamic"` en `expo-build-properties` y una cuenta paga de Apple Developer.

---

## Estructura

```
App.js                      Providers (tema, auth, viaje), splash de 2 s y navegación
app.json                    Config de Expo (íconos, splash, plugins, actualizaciones)
eas.json                    Perfiles de build: development, preview y production
firestore.rules             Reglas de seguridad de Firestore
storage.rules               Reglas de seguridad de Storage
assets/                     Ícono, adaptive icon y splash (rosa de los vientos)
src/
  config/firebaseConfig.js  ← acá van tus claves de Firebase
  services/sdk/             auth, firestore y storage: la única puerta de entrada a Firebase
  services/                 firebase, syncService, weatherService, journalService,
                             (conexión y cola de cambios), expenseBackupService,
                            authService, tripService, expenseService, planService (cuotas),
                            activityService, pollService, checklistService, taskService,
                            bookingService, contactService, fileService (subir y borrar),
                            fileCache (bajar, abrir, compartir, exportar), imageService (elegir y
                            comprimir), profileService, notificationService, reportService
  context/                  AuthContext, TripContext (viajes + gastos en tiempo real), ThemeContext, UploadContext (cola del álbum),
                            ConnectionContext (conexión y pendientes), DownloadContext (para ver sin internet)
  navigation/               RootNavigator (Stack) y MainTabs (TabNavigator)
  screens/                  SplashScreen, LoginScreen, RegistroScreen, ViajesScreen,
                            CrearViajeScreen, UnirseViajeScreen, InicioScreen, GastosScreen,
                            AgregarGastoScreen, SaldosScreen, CuotasScreen, CrearCuotasScreen,
                            DineroScreen (Gastos, Saldos, Cuotas y Gráficos),
                            PlanScreen (ItinerarioScreen, VotacionesScreen, EquipajeScreen, TareasScreen),
                            BitacoraScreen (DiarioScreen → DiarioEntradaScreen, AlbumScreen), EntradaDiarioScreen,
                            MasScreen (PerfilScreen, ListaReservasScreen, DocumentosScreen, ContactosScreen, AjustesScreen),
                            ResumenViajeScreen, AgregarActividadScreen, CrearVotacionScreen,
                            AgregarTareaScreen, AgregarReservaScreen,
                            SubirArchivoScreen, VerArchivoScreen, PerfilScreen
  components/               Countdown, InstallmentBar, PlanCard (cuotas), ExpenseRow, DateTimeField,
                            TimeField, SelectorChips, DraggableList, ActivityCard, PollCard, BookingCard,
                            FileRow, StorageImage, ZoomableImage, SourceDialog, AvatarPicker, MemberChip,
                            ConnectionBar, UpdateNotice, UnconfirmedExpenses,
                            SplitEditor, BudgetCard, BarList, DayColumns,
                            NotificationsBridge, CuotaReminders, TripReminders, NotificationSettings, ...
  constants/                categorías de gastos, estados de actividad, tipos de reserva, plantillas de equipaje
  hooks/                    useCountdown, usePlans, usePlanPayments (cuotas), useTripCollection,
                            useActivities, usePolls, useChecklist, useTasks, useBookings, useContacts,
                            useFiles, useLocalFile
  theme/                    colores, tema de Paper (claro/oscuro + override por viaje), temas de viaje
  utils/                    settle (algoritmo de saldos), split, currency,
                            budget, installments, stats, notifications, report, weather, tripStats, money, dates, itinerary, reorder, polls,
                            checklist, tasks, bookings, files, downloads, writeTracker, expenseBackup, firebaseErrors, ...
tests/                      pruebas de src/utils con node
```

## Diseño

- **Colores:** siempre la paleta de Bitácora (azul petróleo, crema y ámbar), en claro y oscuro (`src/theme/colors.js`). El color de cada viaje solo marca detalles: su ícono, una línea en la portada de Inicio y el borde de su tarjeta en "Mis viajes". Se elige con tonos sugeridos, barras de tono y luz, o escribiendo el HEX.
- **Íconos de viaje:** de línea (Material Community Icons, `TRIP_ICONS` en `src/theme/tripThemes.js`). Los viajes creados con emoji muestran el ícono más parecido.
- **Tipografía:** Manrope en toda la app (`src/theme/fonts.js`); cada peso es una familia, así que no se usa `fontWeight`.
- **Medidas:** espacios y bordes comunes en `src/theme/tokens.js`.
- **Orden:** Plan, Bitácora, Dinero y Más son tableros con una tarjeta por sección (con su estado: próxima actividad, equipaje 12/30, etc.); cada sección se abre como pantalla.
- **Cargas:** skeletons con la forma de cada pantalla (`Skeleton`, `CollectionState`), también en Inicio y en el clima.
- **Splash:** el nativo muestra la brújula y el animado (`SplashScreen`, con `react-native-svg` y Reanimated) dibuja el aro, gira la aguja al norte y muestra el nombre.
- **Barra inferior:** propia (`TabBar`), flotante, con una píldora animada en la pestaña elegida.
- **Tarjetas:** `Panel` (fondo de superficie, borde fino y esquinas de 22) en toda la app, igual que las del tablero.
- **Formularios:** el botón principal queda fijo abajo (`footer` de `ScreenContainer`) y los grupos tienen título. Gastos se agrupa por día con el total de cada uno.

## Cómo funciona

- **Splash:** splash nativo (ícono sobre fondo crema/azul noche) + `SplashScreen` en JS. Dura **2 segundos** como mínimo (`SPLASH_MS` en `App.js`) y espera a que Firebase restaure la sesión.
- **Viajes:** cada viaje tiene nombre, ícono, color, moneda, salida y regreso. Se invita con un **código de 6 caracteres** (Más → Ajustes → Código de invitación).
- **Viajeros sin app:** en Más → Ajustes → Agregar viajero sin app se carga alguien que no tiene la app (nombre y foto opcional). Es una ficha más en `members` (`guest: true`, id `g_...`) y su id va en `trips/{id}.guestIds`, que es lo que miran las reglas. Aparece como cualquiera en gastos (puede pagar y entrar en la división), saldos, cuotas y tareas; no en votaciones ni equipaje, y no recibe avisos. "Sin app" se ve solo en Ajustes. Cualquiera del viaje lo edita; se puede quitar solo si no figura en gastos, pagos, cuotas ni tareas. En cuotas: si debe alguien sin app, quien cobra toca **Registrar una cuota** (queda confirmada); si cobra alguien sin app, el plan lo maneja quien lo creó.
- **Salir del viaje:** desde el ⋮ de la tarjeta en Mis viajes o en Más → Ajustes. No se puede salir con saldo distinto de cero ni con cuotas pendientes (como deudor o como quien cobra). Al salir dejás de ver el viaje; lo que cargaste queda con tu nombre, tus documentos "solo yo" se borran y, si organizabas, la organización pasa al primero que queda. Se vuelve a entrar con el código. Si sos la última persona, se borra todo el viaje (datos, archivos y código). Necesita conexión. No existe "borrar para todos".
- **Pestañas:** Inicio · Dinero · Bitácora · Plan · Más. Plan abre Itinerario, Votaciones, Tareas y Reservas; Bitácora abre el Diario de viaje y el Álbum; Dinero abre Gastos, Saldos, Cuotas y Gráficos; Más tiene tu perfil, Documentos, Equipaje, Contactos, Ajustes, Cambiar de viaje y Cerrar sesión. En el código, `plans` y `planService` son los planes de **cuotas**; la pestaña Plan usa `activities`, `polls`, `checklistItems` y `tasks`.
- **Inicio:** cuenta regresiva hasta el vuelo; durante el viaje muestra "Día X de Y"; después, un aviso para saldar cuentas. También la próxima actividad y el resumen de tareas.
- **Itinerario:** un día por chip, de la salida al regreso. Las actividades se reordenan arrastrando la manija; las nuevas con hora se ubican solas. **Ideas** es la lista de deseos (actividades sin día) y "Asignar día" las pasa al itinerario. Si cambian las fechas del viaje, lo que quede afuera aparece en "Fuera de las fechas".
- **Votaciones:** un voto por persona, que se puede cambiar hasta que quien la creó la cierra. Los votos se ven con nombre. La opción ganadora se puede llevar al itinerario (si hay empate, se elige).
- **Equipaje:** lista compartida (la editan todos) y una personal por integrante: el grupo la ve, pero solo la cambia su dueño. Todo se carga a mano.
- **Tareas:** con responsable opcional; cualquiera puede tildarlas.
- **Reservas:** vuelos, alojamiento, excursiones, autos y otros, en orden cronológico; lo anterior a hoy va a "Ya pasaron". La hora es la local del lugar. Los vuelos suman aerolínea, número, terminal y puerta. El código se copia con un toque. La dirección se busca en Maps tal cual está escrita, sin agregarle el destino.
- **Cuenta regresiva:** hay una sola. Al cargar un vuelo se puede marcar "Es el vuelo de salida": la cuenta usa su fecha y hora, y las sigue si el vuelo cambia. Lo puede marcar cualquier integrante. Editar la salida a mano (Más → Ajustes → Editar viaje) deja de seguirlo.
- **Contactos:** tocar uno llama.
- **Documentos:** fotos y PDF de hasta 10 MB. "Solo yo" los guarda en una carpeta que los demás no pueden leer; "El grupo" los comparte. No se cambia después de subir. No están cifrados de punta a punta: quien administra el proyecto de Firebase puede acceder. Solo quien subió un archivo puede borrarlo.
- **Adjuntos:** las reservas aceptan fotos y PDF (editando la reserva) y los gastos, una foto del ticket. Al borrar una reserva o un gasto, sus archivos quedan en Documentos.
- **Álbum:** fotos de hasta 4096 px más una miniatura, con link opcional a Drive o Google Photos. "Guardar todas" las copia a una carpeta del celular. Al convertirlas a JPEG se descartan datos ocultos, como la ubicación.
- **Archivos en el celular:** se bajan a la caché de la app y se borran al cerrar sesión. Los links de descarga no se guardan, salvo el de la foto de perfil.
- **Perfil:** foto y nombre, editables en Más → tu tarjeta. Se copian a tu ficha de cada viaje.
- **Gastos:** descripción, monto, quién pagó, entre quiénes se divide, categoría y fecha.
- **División:** en partes iguales, por porcentaje o por montos. Lo que le toca a cada uno se guarda en centavos (`shares`) y siempre suma el total; si no sumara, se usan partes iguales. "Todos" son los integrantes de ese momento: quien se suma después no paga gastos anteriores.
- **Otra moneda:** el gasto se convierte con una cotización manual (queda propuesta la última) y se guarda en la moneda del viaje, junto con el monto original.
- **Presupuesto:** total del viaje, lo define cualquier integrante. Avisa al cruzar el 80 % y al pasarse.
- **Gráficos:** por categoría, por persona (lo que le toca o lo que pagó) y por día. Son vistas comunes, sin librerías.
- **Avisos del grupo** (los manda la app de quien hace el cambio; lógica en `src/utils/notifications.js`):
  - Gastos y saldos: gasto nuevo, editado o borrado (a quienes participan) y pago registrado en Saldos (a quien cobra, y a quien paga si lo registró otro).
  - Cuotas: cuota avisada (a quien cobra) y confirmada (a quien pagó).
  - Diario y álbum: entrada nueva, comentario y "X subió N fotos al álbum" (un aviso por tanda).
  - Plan: votación abierta y cerrada, tarea asignada (solo a los encargados nuevos), actividad nueva en el itinerario y reserva nueva.
  - El viaje: cambio de fechas, alguien se sumó o salió.
- **Recordatorios en el celular** (`TripReminders` y `CuotaReminders`, se reprograman con la app abierta): cuenta regresiva (una semana antes, el día anterior a las 20 y 3 horas antes), cada actividad con día y hora (una hora antes), equipaje el día anterior a las 19 si te quedan cosas, y la cuota de cada mes.
- Cada uno apaga temas en **Ajustes → Avisos** (`mutedTopics` en su ficha de cada viaje). Tocar un aviso abre esa sección.
- **Recordatorio de cuotas:** el mismo día del mes para todos los que deben (lo elige quien cobra, 10 por defecto), a las 10. Lo programa cada celular, funciona sin señal y Android puede atrasarlo un poco.
- **Resumen en PDF:** en Dinero → Gráficos. Totales, por persona, transferencias pendientes, por categoría y todos los gastos.
- **Clima:** en Inicio, el del destino con [Open-Meteo](https://open-meteo.com/) (gratis para uso no comercial, hay que citarlo). Busca el lugar por "Ciudad, País"; muestra los días del viaje cuando ya hay pronóstico (hasta 16 días antes). Guarda la última respuesta para verla sin señal.
- **Diario de viaje:** en Bitácora. Es un camino: cada día del viaje es una parada y cada entrada un momento (hora, lugar y cualquier combinación de texto, foto o video, y audio), en orden. Foto o video, nunca los dos; con video no hay audio aparte (ya trae su sonido). El audio (m4a, hasta 15 s, con expo-audio) y el video (mp4, hasta 10 s, solo grabado en el momento, con expo-video) van en la carpeta del grupo de Storage; el video lleva una miniatura `_poster.jpg`. Los dos se bajan recién al tocar play. Cualquiera escribe; cada uno edita y borra lo suyo. Todos pueden poner me gusta / no me gusta (uno por persona; tocar de nuevo lo saca) y comentar. Avisos: una entrada nueva le llega a todo el grupo; un comentario, al autor de la entrada y a quienes ya comentaron. Las reacciones no avisan. Un comentario lo borra quien lo escribió o el autor de la entrada (mantener apretado). Las fotos del diario son aparte del álbum (`kind: 'diario'`) y no aparecen ahí; las viejas, subidas como 'album', se ocultan del álbum si alguna entrada las usa.
- **El viaje en números:** datos curiosos (quién pagó más, el día más caro, comidas pagadas, fotos…). Aparece en Inicio al terminar el viaje y en Dinero → Gráficos.
- **Tipografía:** Manrope (ver Diseño).
- **Saldos:** saldo neto por persona y la lista **mínima de transferencias** para dejar todo en cero. "Marcar como pagado" registra el pago y recalcula. Todo se calcula en centavos para evitar errores de redondeo.
- **Cuotas:** los montos se calculan en centavos y los sueltos van en las primeras cuotas. Alguien pagó por todos (ej. Valentín los vuelos). Se crea un plan (total, cantidad de cuotas, participantes) y cada deudor tiene su barra de progreso. El deudor toca **"Pagué una cuota"** → queda *pendiente* (color de acento) → quien cobró toca **OK** y pasa a *confirmada*. Las reglas de Firestore impiden que alguien confirme sus propias cuotas.

## Sin conexión

- **Leer:** Firestore guarda en el celular lo que ya se vio. Itinerario, reservas, contactos, equipaje, tareas, gastos y saldos se ven sin señal.
- **Escribir:** los cambios quedan en una cola que sobrevive a cerrar la app y se envían al volver la señal. Los formularios no esperan al servidor (`src/utils/writeTracker.js`). Un aviso al pie muestra "Sin conexión" y los cambios pendientes; los gastos pendientes llevan el ícono de una nube.
- **Conflictos:** gana la última escritura que llega al servidor.
- **Gastos:** además de la cola, cada gasto se copia en el celular hasta que el servidor lo confirma (`expenseBackupService`). Al volver la señal se revisa y, si falta, se vuelve a guardar con el mismo id, así que no se duplica. Si el servidor lo rechaza, aparece en Gastos para reintentar o descartar. No protege si se desinstala la app o se borran sus datos antes de sincronizar.
- **Archivos:** los documentos y adjuntos de reservas se descargan solos (se apaga en Más → Ajustes); las fotos del álbum y los tickets, a mano. Se borran al cerrar sesión.
- **Necesitan conexión:** subir o borrar archivos, cambiar el perfil, crear un viaje, unirse a uno y salir de uno.

## Modelo de datos (Firestore)

```
users/{uid}                        perfil básico
tripCodes/{CÓDIGO}                 { tripId, ownerId }  (solo lectura exacta, no se puede listar)
trips/{tripId}                     { name, destination, icon, theme{primary,accent}, currency,
                                     departureAt, returnAt, ownerId, memberIds[], code,
                                     departureBookingId?, transport? (avion|auto|colectivo|tren|barco), albumUrl?, budget? }
  members/{uid}                    { displayName, email, color, photoURL, pushTokens[], mutedTopics[]?, leftAt? }
                                     (leftAt = salió del viaje; la ficha queda para mostrar su nombre)
  expenses/{id}                    { description, amount, paidBy, splitBetween[], category, date,
                                     receiptId | null, writeId,
                                     splitMode: 'equal' | 'percent' | 'exact', splitInput{uid}, shares{uid: centavos},
                                     currency, originalAmount, rate }
  settlements/{id}                 { from, to, amount, date }
  plans/{id}                       { title, totalAmount, installments, creditorId, debtors[{uid,owed}],
                                     reminderDay }
    payments/{id}                  { debtorId, status: 'pending' | 'confirmed' }
  activities/{id}                  { title, day: 'AAAA-MM-DD' | null (idea), time: 'HH:MM' | null, place,
                                     mapsUrl, notes, status: 'idea' | 'reservado' | 'hecho', order, pollId }
  polls/{id}                       { question, options[{id,text}], optionIds[], votes{uid: optionId},
                                     status: 'open' | 'closed', createdBy }
  checklistItems/{id}              { text, scope: 'shared' | 'personal', ownerId, done, doneBy, position }
  tasks/{id}                       { title, assigneeIds[], done, doneBy }  (las viejas: assigneeId)
  bookings/{id}                    { type: 'vuelo' | 'alojamiento' | 'excursion' | 'auto' | 'otro', title, code,
                                     day: 'AAAA-MM-DD', time: 'HH:MM' | null, address, mapsUrl, notes,
                                     flight{airline, number, terminal, gate} | null }
  contacts/{id}                    { name, phone, note }
  journal/{id}                     { day, time: 'HH:MM' | null, place, text, photoFileId, authorId,
                                     audioPath?, audioDuration? (ms), videoPath?, videoThumbPath?,
                                     videoDuration? (ms), videoAspect?, reactions: { uid: 'like' | 'dislike' } }
  journalComments/{id}             { entryId, text, authorId, createdAt }
  files/{id}                       { name, contentType, size, width, height, path, thumbPath, ownerId, bookingId,
                                     kind: 'documento' | 'ticket' | 'album' | 'diario', visibility: 'group' | 'private' }
```

## Archivos (Storage)

```
trips/{tripId}/group/{uid}/{fileId}.jpg | .pdf | _mini.jpg     los lee todo el viaje (jpg y pdf hasta 10 MB)
trips/{tripId}/group/{uid}/{id}.m4a                    audio del diario (hasta 2 MB)
trips/{tripId}/group/{uid}/{id}.mp4 | _poster.jpg      video del diario (hasta 50 MB) y su miniatura
trips/{tripId}/private/{uid}/{fileId}.jpg | .pdf | _mini.jpg   los lee solo su dueño
avatars/{uid}/{fecha}.jpg                                      fotos de perfil
```

## Solución de problemas

- **`Component auth has not been registered yet`:** era del SDK anterior. Con Firebase nativo no hace falta `metro.config.js`.
- **"RNFBAppModule not found" o la app se cierra al abrir:** se está usando Expo Go o un build viejo. Generá un development build nuevo.
- **Error de Kotlin (`metadata version`) al compilar:** `react-native-firebase` necesita Kotlin 2.4.0. Está fijado en `app.json` con `expo-build-properties`.
- **La actualización no llega:** tiene que ser el canal `production` y el mismo `runtimeVersion` que el APK. Compará con `npx eas-cli@latest fingerprint:compare`.
- **Google: `DEVELOPER_ERROR`:** casi siempre es la huella SHA-1 o el nombre del paquete que no coinciden con los de Firebase, o un `GOOGLE_WEB_CLIENT_ID` incorrecto.
- **`permission-denied`:** falta publicar `firestore.rules` en la consola de Firebase.

## Ideas para las próximas versiones

Fondo común y archivo de viajes pasados (con plantillas para clonar un viaje).
