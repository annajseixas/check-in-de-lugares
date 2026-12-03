import * as React from 'react';
import {
  ActivityIndicator,
  Button,
  FlatList,
  Linking,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import * as Location from 'expo-location';
import AsyncStorage from '@react-native-async-storage/async-storage';

const Stack = createNativeStackNavigator();
const CHAVE = '@checkins';

async function buscarEndereco(coords) {
  if (Platform.OS === 'web') return 'Endereço disponível apenas no celular';
  try {
    const [local] = await Location.reverseGeocodeAsync(coords);
    if (!local) return 'Endereço não encontrado';
    return [local.street, local.streetNumber, local.district, local.city, local.region]
      .filter(Boolean)
      .join(', ');
  } catch (erro) {
    return 'Endereço não encontrado';
  }
}

function TelaOndeEstou({ navigation, adicionar }) {
  const [posicao, setPosicao] = React.useState(null);
  const [endereco, setEndereco] = React.useState('');
  const [nome, setNome] = React.useState('');
  const [mensagem, setMensagem] = React.useState('');
  const [negada, setNegada] = React.useState(false);
  const [carregando, setCarregando] = React.useState(false);

  async function obterLocalizacao() {
    setCarregando(true);
    setMensagem('');
    setNegada(false);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setNegada(true);
        setPosicao(null);
        setMensagem('Permissão negada. Autorize o acesso à localização para usar o app.');
        return;
      }
      const atual = await Location.getCurrentPositionAsync({});
      setPosicao(atual.coords);
      setEndereco(await buscarEndereco(atual.coords));
    } catch (erro) {
      setPosicao(null);
      setMensagem('Não foi possível obter a localização. Verifique se o GPS está ligado.');
    } finally {
      setCarregando(false);
    }
  }

  React.useEffect(() => {
    obterLocalizacao();
  }, []);

  function fazerCheckin() {
    if (!nome.trim()) {
      setMensagem('Digite um nome para o lugar.');
      return;
    }
    adicionar({
      id: String(Date.now()),
      nome: nome.trim(),
      latitude: posicao.latitude,
      longitude: posicao.longitude,
      endereco,
      data: new Date().toLocaleString('pt-BR'),
    });
    setNome('');
    setMensagem('Check-in salvo!');
  }

  return (
    <View style={estilos.tela}>
      {carregando && <ActivityIndicator size="large" />}

      {posicao && (
        <View style={estilos.cartao}>
          <Text style={estilos.titulo}>Sua localização</Text>
          <Text>Latitude: {posicao.latitude.toFixed(6)}</Text>
          <Text>Longitude: {posicao.longitude.toFixed(6)}</Text>
          <Text>{endereco}</Text>
          <TextInput
            style={estilos.campo}
            placeholder="Nome do lugar"
            value={nome}
            onChangeText={setNome}
          />
          <Button title="Fazer check-in" onPress={fazerCheckin} disabled={carregando} />
        </View>
      )}

      {mensagem !== '' && <Text style={estilos.mensagem}>{mensagem}</Text>}

      {negada && Platform.OS !== 'web' && (
        <Button title="Abrir configurações" onPress={() => Linking.openSettings()} />
      )}

      <Button title="Atualizar localização" onPress={obterLocalizacao} disabled={carregando} />
      <Button title="Ver lugares visitados" onPress={() => navigation.navigate('Historico')} />
    </View>
  );
}

function TelaHistorico({ lugares, remover }) {
  return (
    <FlatList
      contentContainerStyle={estilos.lista}
      data={lugares}
      keyExtractor={(item) => item.id}
      ListEmptyComponent={<Text>Nenhum lugar registrado ainda.</Text>}
      renderItem={({ item }) => (
        <View style={estilos.cartao}>
          <Text style={estilos.titulo}>{item.nome}</Text>
          <Text>{item.data}</Text>
          <Text>
            {item.latitude.toFixed(6)}, {item.longitude.toFixed(6)}
          </Text>
          <Text>{item.endereco}</Text>
          <Button title="Excluir" color="#c62828" onPress={() => remover(item.id)} />
        </View>
      )}
    />
  );
}

export default function App() {
  const [lugares, setLugares] = React.useState([]);
  const [pronto, setPronto] = React.useState(false);

  React.useEffect(() => {
    AsyncStorage.getItem(CHAVE)
      .then((texto) => texto && setLugares(JSON.parse(texto)))
      .catch(() => {})
      .finally(() => setPronto(true));
  }, []);

  React.useEffect(() => {
    if (pronto) {
      AsyncStorage.setItem(CHAVE, JSON.stringify(lugares)).catch(() => {});
    }
  }, [lugares, pronto]);

  if (!pronto) return <ActivityIndicator style={estilos.inicio} size="large" />;

  const adicionar = (lugar) => setLugares((lista) => [lugar, ...lista]);
  const remover = (id) => setLugares((lista) => lista.filter((l) => l.id !== id));

  return (
    <NavigationContainer>
      <Stack.Navigator>
        <Stack.Screen name="OndeEstou" options={{ title: 'Onde estou' }}>
          {(props) => <TelaOndeEstou {...props} adicionar={adicionar} />}
        </Stack.Screen>
        <Stack.Screen name="Historico" options={{ title: 'Lugares visitados' }}>
          {() => <TelaHistorico lugares={lugares} remover={remover} />}
        </Stack.Screen>
      </Stack.Navigator>
    </NavigationContainer>
  );
}

const estilos = StyleSheet.create({
  inicio: { flex: 1 },
  tela: { flex: 1, padding: 16, gap: 12 },
  lista: { padding: 16, gap: 12 },
  cartao: { backgroundColor: '#fff', padding: 16, borderRadius: 8, gap: 8 },
  titulo: { fontSize: 18, fontWeight: 'bold' },
  campo: { borderWidth: 1, borderColor: '#ccc', borderRadius: 6, padding: 10 },
  mensagem: { textAlign: 'center', color: '#333' },
});