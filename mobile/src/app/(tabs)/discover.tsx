import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  TextInput,
  Pressable,
  ScrollView,
  ActivityIndicator,
  Image,
  FlatList,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import {
  Compass,
  Search,
  TrendingUp,
  TrendingDown,
  RefreshCw,
  Cloud,
  Wind,
  Droplets,
  Star,
} from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api } from '@/lib/api/api';

type DiscoverTab = 'weather' | 'stocks' | 'crypto' | 'movies';

function SegmentControl({
  tabs,
  active,
  onChange,
}: {
  tabs: { key: string; label: string }[];
  active: string;
  onChange: (key: string) => void;
}) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={{ flexGrow: 0 }}
      contentContainerStyle={{ paddingHorizontal: 20, paddingVertical: 14, gap: 8 }}
    >
      {tabs.map((tab) => (
        <Pressable
          key={tab.key}
          onPress={() => onChange(tab.key)}
          style={{
            paddingHorizontal: 18,
            paddingVertical: 8,
            borderRadius: 20,
            backgroundColor: active === tab.key ? '#4A9EFF' : '#0E1420',
            borderWidth: 1,
            borderColor: active === tab.key ? '#4A9EFF' : '#1A2238',
          }}
        >
          <Text style={{ color: active === tab.key ? '#FFFFFF' : '#8899BB', fontSize: 13, fontWeight: '700' }}>
            {tab.label}
          </Text>
        </Pressable>
      ))}
    </ScrollView>
  );
}

type WeatherData = {
  name: string;
  sys?: { country: string };
  main?: { temp: number; feels_like: number; humidity: number };
  weather?: { main: string; description: string }[];
  wind?: { speed: number };
};

function getWeatherEmoji(main: string): string {
  const map: Record<string, string> = {
    Clear: '☀️',
    Clouds: '🌤',
    Rain: '🌧',
    Drizzle: '🌦',
    Thunderstorm: '⛈',
    Snow: '❄️',
    Mist: '🌫',
    Fog: '🌫',
    Haze: '🌫',
  };
  return map[main] ?? '🌡';
}

function WeatherTab() {
  const [city, setCity] = useState<string>('');
  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const fetchWeather = async (q: string) => {
    if (!q.trim()) return;
    setIsLoading(true);
    setError(null);
    try {
      const result = await api.get<WeatherData>(`/api/weather?q=${encodeURIComponent(q.trim())}&units=metric`);
      setWeather(result ?? null);
    } catch {
      setError('City not found. Please try again.');
      setWeather(null);
    } finally {
      setIsLoading(false);
    }
  };

  const weatherMain = weather?.weather?.[0]?.main ?? '';
  const emoji = weatherMain ? getWeatherEmoji(weatherMain) : '🌡';

  return (
    <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 20, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
      <View style={{ flexDirection: 'row', gap: 10, marginBottom: 20 }}>
        <View style={{ flex: 1, backgroundColor: '#0E1420', borderWidth: 1, borderColor: '#1A2238', borderRadius: 14, paddingHorizontal: 16, paddingVertical: 12 }}>
          <TextInput
            testID="weather-search-input"
            value={city}
            onChangeText={setCity}
            placeholder="Search city..."
            placeholderTextColor="#3A4A6B"
            style={{ color: '#FFFFFF', fontSize: 15 }}
            returnKeyType="search"
            onSubmitEditing={() => fetchWeather(city)}
          />
        </View>
        <Pressable
          testID="weather-search-button"
          onPress={() => fetchWeather(city)}
          style={{ width: 48, height: 48, borderRadius: 14, backgroundColor: '#4A9EFF', alignItems: 'center', justifyContent: 'center' }}
        >
          {isLoading ? <ActivityIndicator size="small" color="#FFFFFF" /> : <Search size={20} color="#FFFFFF" strokeWidth={2.5} />}
        </Pressable>
      </View>

      {!!error && <Text style={{ color: '#EF4444', fontSize: 13, textAlign: 'center', marginBottom: 16 }}>{error}</Text>}

      {!!weather && (
        <LinearGradient
          colors={['#0E1420', '#1A2238']}
          style={{ borderRadius: 24, padding: 24, borderWidth: 1, borderColor: '#1A2238' }}
        >
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 16 }}>
            <View>
              <Text style={{ color: '#FFFFFF', fontSize: 26, fontWeight: '800' }}>
                {weather.name}{weather.sys?.country ? `, ${weather.sys.country}` : ''}
              </Text>
              <Text style={{ color: '#8899BB', fontSize: 14, marginTop: 2, textTransform: 'capitalize' }}>
                {weather.weather?.[0]?.description ?? ''}
              </Text>
            </View>
            <Text style={{ fontSize: 52 }}>{emoji}</Text>
          </View>

          <Text style={{ color: '#FFFFFF', fontSize: 64, fontWeight: '800', lineHeight: 72, marginBottom: 4 }}>
            {Math.round(weather.main?.temp ?? 0)}°
          </Text>
          <Text style={{ color: '#8899BB', fontSize: 15, marginBottom: 20 }}>
            Feels like {Math.round(weather.main?.feels_like ?? 0)}°C
          </Text>

          <View style={{ flexDirection: 'row', gap: 12 }}>
            <View style={{ flex: 1, backgroundColor: '#080B1466', borderRadius: 14, padding: 14, alignItems: 'center', borderWidth: 1, borderColor: '#1A2238' }}>
              <Droplets size={20} color="#4A9EFF" strokeWidth={2} />
              <Text style={{ color: '#FFFFFF', fontSize: 18, fontWeight: '700', marginTop: 6 }}>{weather.main?.humidity ?? 0}%</Text>
              <Text style={{ color: '#8899BB', fontSize: 11, marginTop: 2 }}>Humidity</Text>
            </View>
            <View style={{ flex: 1, backgroundColor: '#080B1466', borderRadius: 14, padding: 14, alignItems: 'center', borderWidth: 1, borderColor: '#1A2238' }}>
              <Wind size={20} color="#00D4FF" strokeWidth={2} />
              <Text style={{ color: '#FFFFFF', fontSize: 18, fontWeight: '700', marginTop: 6 }}>{weather.wind?.speed ?? 0}</Text>
              <Text style={{ color: '#8899BB', fontSize: 11, marginTop: 2 }}>m/s Wind</Text>
            </View>
            <View style={{ flex: 1, backgroundColor: '#080B1466', borderRadius: 14, padding: 14, alignItems: 'center', borderWidth: 1, borderColor: '#1A2238' }}>
              <Cloud size={20} color="#8B5CF6" strokeWidth={2} />
              <Text style={{ color: '#FFFFFF', fontSize: 18, fontWeight: '700', marginTop: 6 }}>{weatherMain}</Text>
              <Text style={{ color: '#8899BB', fontSize: 11, marginTop: 2 }}>Condition</Text>
            </View>
          </View>
        </LinearGradient>
      )}
    </ScrollView>
  );
}

type StockData = {
  symbol: string;
  name?: string;
  price?: number;
  change?: number;
  changePercent?: number;
};

const QUICK_PICKS = ['AAPL', 'GOOGL', 'MSFT', 'TSLA', 'NVDA', 'META'];

function StocksTab() {
  const [symbol, setSymbol] = useState<string>('');
  const [stock, setStock] = useState<StockData | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const fetchStock = async (sym: string) => {
    if (!sym.trim()) return;
    setIsLoading(true);
    setError(null);
    try {
      const result = await api.get<StockData>(`/api/stocks/quote?symbol=${encodeURIComponent(sym.trim().toUpperCase())}`);
      setStock(result ?? null);
    } catch {
      setError('Symbol not found. Please try again.');
      setStock(null);
    } finally {
      setIsLoading(false);
    }
  };

  const isPositive = (stock?.change ?? 0) >= 0;

  return (
    <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 20, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
      <View style={{ flexDirection: 'row', gap: 10, marginBottom: 16 }}>
        <View style={{ flex: 1, backgroundColor: '#0E1420', borderWidth: 1, borderColor: '#1A2238', borderRadius: 14, paddingHorizontal: 16, paddingVertical: 12 }}>
          <TextInput
            testID="stocks-search-input"
            value={symbol}
            onChangeText={setSymbol}
            placeholder="Stock symbol (e.g. AAPL)"
            placeholderTextColor="#3A4A6B"
            style={{ color: '#FFFFFF', fontSize: 15 }}
            autoCapitalize="characters"
            returnKeyType="search"
            onSubmitEditing={() => fetchStock(symbol)}
          />
        </View>
        <Pressable
          testID="stocks-search-button"
          onPress={() => fetchStock(symbol)}
          style={{ width: 48, height: 48, borderRadius: 14, backgroundColor: '#4A9EFF', alignItems: 'center', justifyContent: 'center' }}
        >
          {isLoading ? <ActivityIndicator size="small" color="#FFFFFF" /> : <Search size={20} color="#FFFFFF" strokeWidth={2.5} />}
        </Pressable>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0, marginBottom: 20 }}>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {QUICK_PICKS.map((s) => (
            <Pressable
              key={s}
              onPress={() => { setSymbol(s); fetchStock(s); }}
              style={{ paddingHorizontal: 14, paddingVertical: 7, borderRadius: 10, backgroundColor: '#0E1420', borderWidth: 1, borderColor: '#1A2238' }}
            >
              <Text style={{ color: '#8899BB', fontSize: 13, fontWeight: '600' }}>{s}</Text>
            </Pressable>
          ))}
        </View>
      </ScrollView>

      {!!error && <Text style={{ color: '#EF4444', fontSize: 13, textAlign: 'center', marginBottom: 16 }}>{error}</Text>}

      {!!stock && (
        <View style={{ backgroundColor: '#0E1420', borderRadius: 20, padding: 20, borderWidth: 1, borderColor: '#1A2238' }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 }}>
            <View>
              <Text style={{ color: '#FFFFFF', fontSize: 28, fontWeight: '800', letterSpacing: -0.5 }}>{stock.symbol}</Text>
              {!!stock.name && <Text style={{ color: '#8899BB', fontSize: 13, marginTop: 2 }}>{stock.name}</Text>}
            </View>
            <View style={{ backgroundColor: isPositive ? '#22C55E22' : '#EF444422', borderRadius: 10, padding: 8, borderWidth: 1, borderColor: isPositive ? '#22C55E44' : '#EF444444' }}>
              {isPositive ? <TrendingUp size={20} color="#22C55E" strokeWidth={2} /> : <TrendingDown size={20} color="#EF4444" strokeWidth={2} />}
            </View>
          </View>
          <Text style={{ color: '#FFFFFF', fontSize: 40, fontWeight: '800', marginBottom: 8 }}>
            ${(stock.price ?? 0).toFixed(2)}
          </Text>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <View style={{ backgroundColor: isPositive ? '#22C55E22' : '#EF444422', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 6, borderWidth: 1, borderColor: isPositive ? '#22C55E44' : '#EF444444' }}>
              <Text style={{ color: isPositive ? '#22C55E' : '#EF4444', fontSize: 14, fontWeight: '700' }}>
                {isPositive ? '+' : ''}{(stock.change ?? 0).toFixed(2)}
              </Text>
            </View>
            <View style={{ backgroundColor: isPositive ? '#22C55E22' : '#EF444422', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 6, borderWidth: 1, borderColor: isPositive ? '#22C55E44' : '#EF444444' }}>
              <Text style={{ color: isPositive ? '#22C55E' : '#EF4444', fontSize: 14, fontWeight: '700' }}>
                {isPositive ? '+' : ''}{(stock.changePercent ?? 0).toFixed(2)}%
              </Text>
            </View>
          </View>
        </View>
      )}
    </ScrollView>
  );
}

const CRYPTO_PAIRS = ['BTC/USD', 'ETH/USD', 'SOL/USD', 'DOGE/USD', 'XRP/USD'];

type CryptoRate = {
  rate?: number;
  from?: string;
  to?: string;
};

function CryptoTab() {
  const [fromCurrency, setFromCurrency] = useState<string>('BTC');
  const [toCurrency, setToCurrency] = useState<string>('USD');
  const [rate, setRate] = useState<CryptoRate | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const fetchRate = useCallback(async (from: string, to: string) => {
    setIsLoading(true);
    setError(null);
    try {
      const result = await api.get<CryptoRate>(`/api/crypto/rate?from_currency=${from}&to_currency=${to}`);
      setRate(result ?? null);
    } catch {
      setError('Failed to fetch rate. Please try again.');
      setRate(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchRate(fromCurrency, toCurrency);
  }, [fetchRate, fromCurrency, toCurrency]);

  return (
    <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 20, paddingBottom: 40 }}>
      <Text style={{ color: '#8899BB', fontSize: 12, fontWeight: '700', letterSpacing: 1, marginBottom: 10, textTransform: 'uppercase' }}>
        Popular Pairs
      </Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0, marginBottom: 24 }}>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {CRYPTO_PAIRS.map((pair) => {
            const [f, t] = pair.split('/');
            const isActive = fromCurrency === f && toCurrency === t;
            return (
              <Pressable
                key={pair}
                onPress={() => { setFromCurrency(f); setToCurrency(t); }}
                style={{ paddingHorizontal: 16, paddingVertical: 8, borderRadius: 12, backgroundColor: isActive ? '#4A9EFF22' : '#0E1420', borderWidth: 1, borderColor: isActive ? '#4A9EFF' : '#1A2238' }}
              >
                <Text style={{ color: isActive ? '#4A9EFF' : '#8899BB', fontSize: 13, fontWeight: '600' }}>{pair}</Text>
              </Pressable>
            );
          })}
        </View>
      </ScrollView>

      <LinearGradient
        colors={['#0E1420', '#1A2238']}
        style={{ borderRadius: 24, padding: 28, borderWidth: 1, borderColor: '#1A2238', alignItems: 'center', marginBottom: 20 }}
      >
        <Text style={{ color: '#8899BB', fontSize: 14, marginBottom: 8 }}>Exchange Rate</Text>
        <Text style={{ color: '#FFFFFF', fontSize: 18, fontWeight: '700', marginBottom: 4 }}>
          1 {fromCurrency} =
        </Text>
        {isLoading ? (
          <ActivityIndicator size="large" color="#4A9EFF" style={{ marginVertical: 16 }} />
        ) : (
          <Text style={{ color: '#4A9EFF', fontSize: 48, fontWeight: '800', letterSpacing: -1, marginBottom: 4 }}>
            {rate?.rate ? rate.rate.toLocaleString('en-US', { maximumFractionDigits: 4 }) : '—'}
          </Text>
        )}
        <Text style={{ color: '#8899BB', fontSize: 16, fontWeight: '600' }}>{toCurrency}</Text>
      </LinearGradient>

      {!!error && <Text style={{ color: '#EF4444', fontSize: 13, textAlign: 'center', marginBottom: 16 }}>{error}</Text>}

      <Pressable
        testID="crypto-refresh-button"
        onPress={() => fetchRate(fromCurrency, toCurrency)}
        style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: '#0E1420', borderRadius: 14, padding: 14, borderWidth: 1, borderColor: '#1A2238' }}
      >
        <RefreshCw size={16} color="#8899BB" strokeWidth={2} />
        <Text style={{ color: '#8899BB', fontSize: 14, fontWeight: '600' }}>Refresh Rate</Text>
      </Pressable>
    </ScrollView>
  );
}

type Movie = {
  id: number;
  title: string;
  poster_path?: string;
  vote_average?: number;
  overview?: string;
};

function StarRating({ rating }: { rating: number }) {
  const stars = Math.round((rating / 10) * 5);
  return (
    <View style={{ flexDirection: 'row', gap: 2 }}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star
          key={i}
          size={10}
          color={i <= stars ? '#F59E0B' : '#3A4A6B'}
          strokeWidth={2}
          fill={i <= stars ? '#F59E0B' : 'transparent'}
        />
      ))}
    </View>
  );
}

function MovieCard({ movie }: { movie: Movie }) {
  const posterUri = movie.poster_path
    ? `https://image.tmdb.org/t/p/w200${movie.poster_path}`
    : null;

  return (
    <View style={{ width: 130, marginRight: 12 }}>
      <View style={{ width: 130, height: 195, borderRadius: 14, overflow: 'hidden', backgroundColor: '#0E1420', marginBottom: 8, borderWidth: 1, borderColor: '#1A2238' }}>
        {!!posterUri && (
          <Image source={{ uri: posterUri }} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
        )}
        {!posterUri && (
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ fontSize: 32 }}>🎬</Text>
          </View>
        )}
      </View>
      <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '700', marginBottom: 3 }} numberOfLines={2}>{movie.title}</Text>
      <StarRating rating={movie.vote_average ?? 0} />
    </View>
  );
}

function MoviesTab() {
  const [query, setQuery] = useState<string>('');
  const [trending, setTrending] = useState<Movie[]>([]);
  const [searchResults, setSearchResults] = useState<Movie[]>([]);
  const [isLoadingTrending, setIsLoadingTrending] = useState<boolean>(false);
  const [isSearching, setIsSearching] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const loadTrending = async () => {
      setIsLoadingTrending(true);
      try {
        const result = await api.get<Movie[]>('/api/movies/trending');
        setTrending(result ?? []);
      } catch {
        setError('Failed to load trending movies.');
      } finally {
        setIsLoadingTrending(false);
      }
    };
    loadTrending();
  }, []);

  const handleSearch = async () => {
    if (!query.trim()) return;
    setIsSearching(true);
    setError(null);
    try {
      const result = await api.get<Movie[]>(`/api/movies/search?query=${encodeURIComponent(query.trim())}`);
      setSearchResults(result ?? []);
    } catch {
      setError('Search failed. Please try again.');
    } finally {
      setIsSearching(false);
    }
  };

  const displayMovies = query.trim() && searchResults.length > 0 ? searchResults : trending;
  const sectionTitle = query.trim() && searchResults.length > 0 ? 'Search Results' : 'Trending Now';

  return (
    <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 20, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
      <View style={{ flexDirection: 'row', gap: 10, marginBottom: 24 }}>
        <View style={{ flex: 1, backgroundColor: '#0E1420', borderWidth: 1, borderColor: '#1A2238', borderRadius: 14, paddingHorizontal: 16, paddingVertical: 12 }}>
          <TextInput
            testID="movies-search-input"
            value={query}
            onChangeText={setQuery}
            placeholder="Search movies..."
            placeholderTextColor="#3A4A6B"
            style={{ color: '#FFFFFF', fontSize: 15 }}
            returnKeyType="search"
            onSubmitEditing={handleSearch}
          />
        </View>
        <Pressable
          testID="movies-search-button"
          onPress={handleSearch}
          style={{ width: 48, height: 48, borderRadius: 14, backgroundColor: '#4A9EFF', alignItems: 'center', justifyContent: 'center' }}
        >
          {isSearching ? <ActivityIndicator size="small" color="#FFFFFF" /> : <Search size={20} color="#FFFFFF" strokeWidth={2.5} />}
        </Pressable>
      </View>

      {!!error && <Text style={{ color: '#EF4444', fontSize: 13, textAlign: 'center', marginBottom: 16 }}>{error}</Text>}

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 14 }}>
        <Text style={{ color: '#FFFFFF', fontSize: 18, fontWeight: '800' }}>{sectionTitle}</Text>
        {!!isLoadingTrending && <ActivityIndicator size="small" color="#4A9EFF" />}
      </View>

      <FlatList
        data={displayMovies}
        keyExtractor={(item) => item.id.toString()}
        renderItem={({ item }) => <MovieCard movie={item} />}
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ flexGrow: 0 }}
        contentContainerStyle={{ paddingBottom: 8 }}
        testID="movies-list"
      />
    </ScrollView>
  );
}

export default function DiscoverScreen() {
  const [activeTab, setActiveTab] = useState<DiscoverTab>('weather');
  const insets = useSafeAreaInsets();

  const tabs = [
    { key: 'weather', label: '🌤 Weather' },
    { key: 'stocks', label: '📈 Stocks' },
    { key: 'crypto', label: '₿ Crypto' },
    { key: 'movies', label: '🎬 Movies' },
  ];

  return (
    <View style={{ flex: 1, backgroundColor: '#080B14' }}>
      <View
        style={{
          paddingTop: insets.top + 8,
          paddingHorizontal: 20,
          paddingBottom: 4,
          backgroundColor: '#080B14',
          borderBottomWidth: 1,
          borderBottomColor: '#1A2238',
          flexDirection: 'row',
          alignItems: 'center',
          gap: 10,
        }}
      >
        <LinearGradient
          colors={['#00D4FF', '#4A9EFF']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{ width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center' }}
        >
          <Compass size={17} color="#FFFFFF" strokeWidth={2.5} />
        </LinearGradient>
        <Text style={{ color: '#FFFFFF', fontSize: 22, fontWeight: '800', letterSpacing: -0.5 }}>Discover</Text>
        <View style={{ flex: 1 }} />
        <View style={{ backgroundColor: '#00D4FF22', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 4, borderWidth: 1, borderColor: '#00D4FF44' }}>
          <Text style={{ color: '#00D4FF', fontSize: 11, fontWeight: '700' }}>LIVE DATA</Text>
        </View>
      </View>

      <SegmentControl tabs={tabs} active={activeTab} onChange={(k) => setActiveTab(k as DiscoverTab)} />

      {activeTab === 'weather' && <WeatherTab />}
      {activeTab === 'stocks' && <StocksTab />}
      {activeTab === 'crypto' && <CryptoTab />}
      {activeTab === 'movies' && <MoviesTab />}
    </View>
  );
}
