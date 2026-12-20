import { Tabs } from 'expo-router';

export default function TabsLayout() {
  return (
    <Tabs>
      <Tabs.Screen name="index" options={{ title: 'Envanter' }} />
      <Tabs.Screen name="scan" options={{ title: 'Değerlendir' }} />
      <Tabs.Screen name="report" options={{ title: 'Karnem' }} />
    </Tabs>
  );
}
