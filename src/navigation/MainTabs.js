import React, { useEffect } from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';

import CuotaReminders from '../components/CuotaReminders';
import TripReminders from '../components/TripReminders';
import LoadingView from '../components/LoadingView';
import TabBar from '../components/TabBar';
import { useTrip } from '../context/TripContext';
import BitacoraScreen from '../screens/BitacoraScreen';
import DineroScreen from '../screens/DineroScreen';
import InicioScreen from '../screens/InicioScreen';
import MasScreen from '../screens/MasScreen';
import PlanScreen from '../screens/PlanScreen';

const Tab = createBottomTabNavigator();

// Pestañas principales. Cada una dibuja su propio encabezado; la barra es TabBar.
export default function MainTabs({ navigation }) {
  const { currentTrip, currentTripId } = useTrip();

  // Si el viaje abierto dejó de existir (o ya no soy parte), vuelve a la lista de viajes.
  useEffect(() => {
    if (!currentTripId) navigation.reset({ index: 0, routes: [{ name: 'Viajes' }] });
  }, [currentTripId, navigation]);

  // Si el viaje todavía está llegando (por ejemplo, recién me uní), muestra su forma mientras carga.
  if (!currentTrip) return <LoadingView />;

  return (
    <>
      <CuotaReminders />
      <TripReminders />
      <Tab.Navigator screenOptions={{ headerShown: false }} tabBar={(props) => <TabBar {...props} />}>
        <Tab.Screen name="Inicio" component={InicioScreen} />
        <Tab.Screen name="Dinero" component={DineroScreen} />
        <Tab.Screen name="Bitacora" component={BitacoraScreen} />
        <Tab.Screen name="Plan" component={PlanScreen} />
        <Tab.Screen name="Mas" component={MasScreen} />
      </Tab.Navigator>
    </>
  );
}
