import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useTheme } from 'react-native-paper';

import { useAuth } from '../context/AuthContext';
import { useTrip } from '../context/TripContext';
import AgregarActividadScreen from '../screens/AgregarActividadScreen';
import AgregarContactoScreen from '../screens/AgregarContactoScreen';
import AgregarGastoScreen from '../screens/AgregarGastoScreen';
import AgregarReservaScreen from '../screens/AgregarReservaScreen';
import AgregarTareaScreen from '../screens/AgregarTareaScreen';
import AjustesScreen from '../screens/AjustesScreen';
import CrearCuotasScreen from '../screens/CrearCuotasScreen';
import CrearViajeScreen from '../screens/CrearViajeScreen';
import CrearVotacionScreen from '../screens/CrearVotacionScreen';
import EntradaDiarioScreen from '../screens/EntradaDiarioScreen';
import LoginScreen from '../screens/LoginScreen';
import PerfilScreen from '../screens/PerfilScreen';
import RegistroScreen from '../screens/RegistroScreen';
import ResumenViajeScreen from '../screens/ResumenViajeScreen';
import SubirArchivoScreen from '../screens/SubirArchivoScreen';
import UnirseViajeScreen from '../screens/UnirseViajeScreen';
import VerArchivoScreen from '../screens/VerArchivoScreen';
import ViajesScreen from '../screens/ViajesScreen';
import AlbumScreen from '../screens/AlbumScreen';
import ContactosScreen from '../screens/ContactosScreen';
import CuotasScreen from '../screens/CuotasScreen';
import DiarioEntradaScreen from '../screens/DiarioEntradaScreen';
import DiarioScreen from '../screens/DiarioScreen';
import DocumentosScreen from '../screens/DocumentosScreen';
import EquipajeScreen from '../screens/EquipajeScreen';
import GastosScreen from '../screens/GastosScreen';
import GraficosScreen from '../screens/GraficosScreen';
import ItinerarioScreen from '../screens/ItinerarioScreen';
import ListaReservasScreen from '../screens/ListaReservasScreen';
import SaldosScreen from '../screens/SaldosScreen';
import TareasScreen from '../screens/TareasScreen';
import VotacionesScreen from '../screens/VotacionesScreen';
import { fonts } from '../theme/fonts';
import MainTabs from './MainTabs';

const Stack = createNativeStackNavigator();

export default function RootNavigator() {
  const theme = useTheme();
  const { user } = useAuth();
  const { currentTrip } = useTrip();

  const screenOptions = {
    headerStyle: { backgroundColor: theme.colors.background },
    headerTintColor: theme.colors.onSurface,
    headerShadowVisible: false,
    headerTitleStyle: { fontFamily: fonts.bold, fontSize: 18 },
    headerBackTitleVisible: false,
    contentStyle: { backgroundColor: theme.colors.background },
  };

  // Sin sesión: login / registro
  if (!user) {
    return (
      <Stack.Navigator screenOptions={{ ...screenOptions, headerShown: false }}>
        <Stack.Screen name="Login" component={LoginScreen} />
        <Stack.Screen name="Registro" component={RegistroScreen} />
      </Stack.Navigator>
    );
  }

  // Con sesión: si ya hay un viaje elegido arranca en las tabs, si no en la lista de viajes
  return (
    <Stack.Navigator initialRouteName={currentTrip ? 'Main' : 'Viajes'} screenOptions={screenOptions}>
      <Stack.Screen name="Viajes" component={ViajesScreen} options={{ headerShown: false }} />
      <Stack.Screen name="Main" component={MainTabs} options={{ headerShown: false }} />
      {/* Secciones de cada pestaña (se abren desde su tablero) */}
      <Stack.Screen name="Itinerario" component={ItinerarioScreen} />
      <Stack.Screen name="Votaciones" component={VotacionesScreen} />
      <Stack.Screen name="Equipaje" component={EquipajeScreen} />
      <Stack.Screen name="Tareas" component={TareasScreen} />
      <Stack.Screen name="Diario" component={DiarioScreen} options={{ title: 'Diario de viaje' }} />
      <Stack.Screen name="DiarioEntrada" component={DiarioEntradaScreen} options={{ title: '' }} />
      <Stack.Screen name="Gastos" component={GastosScreen} />
      <Stack.Screen name="Saldos" component={SaldosScreen} />
      <Stack.Screen name="Cuotas" component={CuotasScreen} />
      <Stack.Screen name="Graficos" component={GraficosScreen} options={{ title: 'Gráficos' }} />
      <Stack.Screen name="ListaReservas" component={ListaReservasScreen} options={{ title: 'Reservas' }} />
      <Stack.Screen name="Documentos" component={DocumentosScreen} />
      <Stack.Screen name="Contactos" component={ContactosScreen} />
      <Stack.Screen name="Album" component={AlbumScreen} options={{ title: 'Álbum' }} />
      <Stack.Screen
        name="CrearViaje"
        component={CrearViajeScreen}
        options={({ route }) => ({ title: route.params && route.params.editing ? 'Editar viaje' : 'Nuevo viaje' })}
      />
      <Stack.Screen name="UnirseViaje" component={UnirseViajeScreen} options={{ title: 'Unirme a un viaje' }} />
      <Stack.Screen
        name="AgregarGasto"
        component={AgregarGastoScreen}
        options={({ route }) => ({
          title: route.params && route.params.expenseId ? 'Editar gasto' : 'Nuevo gasto',
        })}
      />
      <Stack.Screen name="CrearCuotas" component={CrearCuotasScreen} options={{ title: 'Nuevo plan de cuotas' }} />
      <Stack.Screen
        name="AgregarActividad"
        component={AgregarActividadScreen}
        options={({ route }) => ({
          title: route.params && route.params.activityId ? 'Editar actividad' : 'Nueva actividad',
        })}
      />
      <Stack.Screen name="CrearVotacion" component={CrearVotacionScreen} options={{ title: 'Nueva votación' }} />
      <Stack.Screen
        name="AgregarTarea"
        component={AgregarTareaScreen}
        options={({ route }) => ({
          title: route.params && route.params.taskId ? 'Editar tarea' : 'Nueva tarea',
        })}
      />
      <Stack.Screen
        name="AgregarReserva"
        component={AgregarReservaScreen}
        options={({ route }) => ({
          title: route.params && route.params.bookingId ? 'Editar reserva' : 'Nueva reserva',
        })}
      />
      <Stack.Screen
        name="AgregarContacto"
        component={AgregarContactoScreen}
        options={({ route }) => ({
          title: route.params && route.params.contactId ? 'Editar contacto' : 'Nuevo contacto',
        })}
      />
      <Stack.Screen
        name="SubirArchivo"
        component={SubirArchivoScreen}
        options={({ route }) => ({
          title: route.params && route.params.fileId ? 'Editar archivo' : 'Subir documento',
        })}
      />
      <Stack.Screen name="VerArchivo" component={VerArchivoScreen} options={{ title: '' }} />
      <Stack.Screen name="Perfil" component={PerfilScreen} options={{ title: 'Mi perfil' }} />
      <Stack.Screen name="Ajustes" component={AjustesScreen} />
      <Stack.Screen
        name="EntradaDiario"
        component={EntradaDiarioScreen}
        options={({ route }) => ({ title: route.params && route.params.entryId ? 'Editar entrada' : 'Nueva entrada' })}
      />
      <Stack.Screen name="ResumenViaje" component={ResumenViajeScreen} options={{ title: 'Resumen del viaje' }} />
    </Stack.Navigator>
  );
}
