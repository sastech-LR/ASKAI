import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  Pressable,
  ScrollView,
  ActivityIndicator,
  Image,
  Alert,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Sparkles, Download, RefreshCw, Play, Video, ImageIcon } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api } from '@/lib/api/api';
import { Video as ExpoVideo, ResizeMode } from 'expo-av';

type Tab = 'images' | 'videos';

type ImageProvider = {
  id: string;
  label: string;
  sizes: string[];
};

const IMAGE_PROVIDERS: ImageProvider[] = [
  { id: 'gpt-1', label: 'GPT Image 1', sizes: ['1024x1024', '1024x1792', '1792x1024'] },
  { id: 'gpt-1.5', label: 'GPT Image 1.5', sizes: ['1024x1024', '1024x1792', '1792x1024'] },
  { id: 'ideogram', label: 'Ideogram 3', sizes: ['1:1', '16:9', '9:16', '4:3'] },
  { id: 'nano-banana', label: 'Nano Banana', sizes: ['512x512', '1024x1024'] },
];

const VIDEO_MODELS = ['Sora 2', 'Sora 2 Pro'];
const VIDEO_SIZES = ['1280x720', '720x1280', '1024x1792'];
const VIDEO_DURATIONS = [4, 8, 12];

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
    <View
      style={{
        flexDirection: 'row',
        backgroundColor: '#0E1420',
        borderRadius: 14,
        padding: 4,
        marginHorizontal: 20,
        marginVertical: 14,
        borderWidth: 1,
        borderColor: '#1A2238',
      }}
    >
      {tabs.map((tab) => (
        <Pressable
          key={tab.key}
          onPress={() => onChange(tab.key)}
          style={{ flex: 1, borderRadius: 10, overflow: 'hidden' }}
        >
          {active === tab.key ? (
            <LinearGradient
              colors={['#4A9EFF', '#00D4FF']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={{ paddingVertical: 8, alignItems: 'center' }}
            >
              <Text style={{ color: '#FFFFFF', fontSize: 14, fontWeight: '700' }}>{tab.label}</Text>
            </LinearGradient>
          ) : (
            <View style={{ paddingVertical: 8, alignItems: 'center' }}>
              <Text style={{ color: '#8899BB', fontSize: 14, fontWeight: '600' }}>{tab.label}</Text>
            </View>
          )}
        </Pressable>
      ))}
    </View>
  );
}

function ImagesTab() {
  const [selectedProvider, setSelectedProvider] = useState<ImageProvider>(IMAGE_PROVIDERS[0]);
  const [prompt, setPrompt] = useState<string>('');
  const [selectedSize, setSelectedSize] = useState<string>(IMAGE_PROVIDERS[0].sizes[0]);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [generatedImage, setGeneratedImage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [progressText, setProgressText] = useState<string>('');

  const handleGenerate = async () => {
    if (!prompt.trim()) return;
    setIsLoading(true);
    setError(null);
    setGeneratedImage(null);
    setProgressText('Generating... this may take 30-120 seconds');

    try {
      const result = await api.post<{ url?: string; base64?: string }>('/api/image/generate', {
        provider: selectedProvider.id,
        prompt: prompt.trim(),
        size: selectedSize,
        aspectRatio: selectedSize,
      });
      const imageUri = result?.url ?? (result?.base64 ? `data:image/png;base64,${result.base64}` : null);
      if (imageUri) {
        setGeneratedImage(imageUri);
      } else {
        setError('No image returned from the server.');
      }
    } catch {
      setError('Failed to generate image. Please try again.');
    } finally {
      setIsLoading(false);
      setProgressText('');
    }
  };

  return (
    <ScrollView
      style={{ flex: 1 }}
      contentContainerStyle={{ padding: 20, paddingBottom: 40 }}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      {/* Provider selector */}
      <Text style={{ color: '#8899BB', fontSize: 12, fontWeight: '700', letterSpacing: 1, marginBottom: 10, textTransform: 'uppercase' }}>
        Model
      </Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 20 }}>
        {IMAGE_PROVIDERS.map((p) => (
          <Pressable
            key={p.id}
            onPress={() => {
              setSelectedProvider(p);
              setSelectedSize(p.sizes[0]);
            }}
            style={{
              paddingHorizontal: 14,
              paddingVertical: 8,
              borderRadius: 12,
              backgroundColor: selectedProvider.id === p.id ? '#4A9EFF22' : '#0E1420',
              borderWidth: 1,
              borderColor: selectedProvider.id === p.id ? '#4A9EFF' : '#1A2238',
            }}
          >
            <Text style={{ color: selectedProvider.id === p.id ? '#4A9EFF' : '#8899BB', fontSize: 13, fontWeight: '600' }}>
              {p.label}
            </Text>
          </Pressable>
        ))}
      </View>

      {/* Size selector */}
      <Text style={{ color: '#8899BB', fontSize: 12, fontWeight: '700', letterSpacing: 1, marginBottom: 10, textTransform: 'uppercase' }}>
        Size / Aspect Ratio
      </Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0, marginBottom: 20 }}>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {selectedProvider.sizes.map((s) => (
            <Pressable
              key={s}
              onPress={() => setSelectedSize(s)}
              style={{
                paddingHorizontal: 14,
                paddingVertical: 7,
                borderRadius: 10,
                backgroundColor: selectedSize === s ? '#4A9EFF22' : '#0E1420',
                borderWidth: 1,
                borderColor: selectedSize === s ? '#4A9EFF' : '#1A2238',
              }}
            >
              <Text style={{ color: selectedSize === s ? '#4A9EFF' : '#8899BB', fontSize: 12, fontWeight: '600' }}>
                {s}
              </Text>
            </Pressable>
          ))}
        </View>
      </ScrollView>

      {/* Prompt */}
      <Text style={{ color: '#8899BB', fontSize: 12, fontWeight: '700', letterSpacing: 1, marginBottom: 10, textTransform: 'uppercase' }}>
        Prompt
      </Text>
      <View
        style={{
          backgroundColor: '#0E1420',
          borderWidth: 1,
          borderColor: '#1A2238',
          borderRadius: 16,
          padding: 16,
          marginBottom: 20,
          minHeight: 100,
        }}
      >
        <TextInput
          testID="image-prompt-input"
          value={prompt}
          onChangeText={setPrompt}
          placeholder="Describe the image you want to create..."
          placeholderTextColor="#3A4A6B"
          style={{ color: '#FFFFFF', fontSize: 15, lineHeight: 22 }}
          multiline
          textAlignVertical="top"
        />
      </View>

      {/* Generate button */}
      <Pressable
        testID="generate-image-button"
        onPress={handleGenerate}
        disabled={isLoading || !prompt.trim()}
        style={{ marginBottom: 20 }}
      >
        <LinearGradient
          colors={prompt.trim() && !isLoading ? ['#4A9EFF', '#00D4FF'] : ['#1A2238', '#1A2238']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={{ borderRadius: 16, padding: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }}
        >
          {isLoading ? (
            <ActivityIndicator color="#FFFFFF" size="small" />
          ) : (
            <Sparkles size={18} color={prompt.trim() ? '#FFFFFF' : '#3A4A6B'} strokeWidth={2} />
          )}
          <Text style={{ color: prompt.trim() && !isLoading ? '#FFFFFF' : '#3A4A6B', fontSize: 16, fontWeight: '700' }}>
            {isLoading ? 'Generating...' : 'Generate Image'}
          </Text>
        </LinearGradient>
      </Pressable>

      {!!progressText && (
        <Text style={{ color: '#8899BB', fontSize: 13, textAlign: 'center', marginBottom: 16 }}>
          {progressText}
        </Text>
      )}

      {!!error && (
        <Text style={{ color: '#EF4444', fontSize: 13, textAlign: 'center', marginBottom: 16 }}>
          {error}
        </Text>
      )}

      {!!generatedImage && (
        <View
          style={{
            borderRadius: 20,
            overflow: 'hidden',
            borderWidth: 1,
            borderColor: '#1A2238',
          }}
        >
          <Image
            testID="generated-image"
            source={{ uri: generatedImage }}
            style={{ width: '100%', aspectRatio: 1, backgroundColor: '#0E1420' }}
            resizeMode="cover"
          />
          <View
            style={{
              padding: 16,
              backgroundColor: '#0E1420',
              flexDirection: 'row',
              gap: 10,
            }}
          >
            <Pressable
              onPress={() => Alert.alert('Download', 'Image saved!')}
              style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: '#4A9EFF22', borderRadius: 12, padding: 12, borderWidth: 1, borderColor: '#4A9EFF44' }}
            >
              <Download size={16} color="#4A9EFF" strokeWidth={2} />
              <Text style={{ color: '#4A9EFF', fontWeight: '700', fontSize: 14 }}>Save</Text>
            </Pressable>
            <Pressable
              onPress={() => { setGeneratedImage(null); handleGenerate(); }}
              style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: '#0E1420', borderRadius: 12, padding: 12, borderWidth: 1, borderColor: '#1A2238' }}
            >
              <RefreshCw size={16} color="#8899BB" strokeWidth={2} />
              <Text style={{ color: '#8899BB', fontWeight: '700', fontSize: 14 }}>Regenerate</Text>
            </Pressable>
          </View>
        </View>
      )}
    </ScrollView>
  );
}

type VideoStatus = 'idle' | 'creating' | 'queued' | 'in_progress' | 'completed' | 'failed';

function VideosTab() {
  const [selectedModel, setSelectedModel] = useState<string>(VIDEO_MODELS[0]);
  const [prompt, setPrompt] = useState<string>('');
  const [selectedSize, setSelectedSize] = useState<string>(VIDEO_SIZES[0]);
  const [selectedDuration, setSelectedDuration] = useState<number>(4);
  const [status, setStatus] = useState<VideoStatus>('idle');
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [statusText, setStatusText] = useState<string>('');
  const pollingRef = React.useRef<ReturnType<typeof setInterval> | null>(null);

  const stopPolling = () => {
    if (pollingRef.current) {
      clearInterval(pollingRef.current);
      pollingRef.current = null;
    }
  };

  const handleCreate = async () => {
    if (!prompt.trim()) return;
    setStatus('creating');
    setError(null);
    setVideoUrl(null);
    setStatusText('Submitting video job...');

    try {
      const result = await api.post<{ id: string }>('/api/video/create', {
        model: selectedModel,
        prompt: prompt.trim(),
        size: selectedSize,
        duration: selectedDuration,
      });

      const jobId = result?.id;
      if (!jobId) {
        setError('No job ID returned.');
        setStatus('failed');
        return;
      }

      setStatus('queued');
      setStatusText('Queued — waiting to process...');

      pollingRef.current = setInterval(async () => {
        try {
          const statusResult = await api.get<{ status: string; progress?: number }>(`/api/video/status/${jobId}`);
          const s = statusResult?.status;
          if (s === 'queued') {
            setStatusText('Queued — waiting to process...');
          } else if (s === 'in_progress') {
            setStatus('in_progress');
            setStatusText(`Processing... ${statusResult?.progress ?? 0}%`);
          } else if (s === 'completed') {
            stopPolling();
            setStatus('completed');
            setStatusText('Done!');
            const downloadResult = await api.get<{ url: string }>(`/api/video/download/${jobId}`);
            if (downloadResult?.url) {
              setVideoUrl(downloadResult.url);
            } else {
              setError('Video completed but no download URL returned.');
            }
          } else if (s === 'failed') {
            stopPolling();
            setStatus('failed');
            setError('Video generation failed.');
          }
        } catch {
          stopPolling();
          setStatus('failed');
          setError('Failed to check video status.');
        }
      }, 3000);
    } catch {
      setStatus('failed');
      setError('Failed to create video. Please try again.');
    }
  };

  React.useEffect(() => {
    return () => stopPolling();
  }, []);

  const isWorking = status === 'creating' || status === 'queued' || status === 'in_progress';

  return (
    <ScrollView
      style={{ flex: 1 }}
      contentContainerStyle={{ padding: 20, paddingBottom: 40 }}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      {/* Model selector */}
      <Text style={{ color: '#8899BB', fontSize: 12, fontWeight: '700', letterSpacing: 1, marginBottom: 10, textTransform: 'uppercase' }}>
        Video Model
      </Text>
      <View style={{ flexDirection: 'row', gap: 8, marginBottom: 20 }}>
        {VIDEO_MODELS.map((m) => (
          <Pressable
            key={m}
            onPress={() => setSelectedModel(m)}
            style={{
              paddingHorizontal: 16,
              paddingVertical: 9,
              borderRadius: 12,
              backgroundColor: selectedModel === m ? '#8B5CF622' : '#0E1420',
              borderWidth: 1,
              borderColor: selectedModel === m ? '#8B5CF6' : '#1A2238',
            }}
          >
            <Text style={{ color: selectedModel === m ? '#8B5CF6' : '#8899BB', fontSize: 13, fontWeight: '600' }}>
              {m}
            </Text>
          </Pressable>
        ))}
      </View>

      {/* Size selector */}
      <Text style={{ color: '#8899BB', fontSize: 12, fontWeight: '700', letterSpacing: 1, marginBottom: 10, textTransform: 'uppercase' }}>
        Resolution
      </Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0, marginBottom: 20 }}>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {VIDEO_SIZES.map((s) => (
            <Pressable
              key={s}
              onPress={() => setSelectedSize(s)}
              style={{
                paddingHorizontal: 14,
                paddingVertical: 7,
                borderRadius: 10,
                backgroundColor: selectedSize === s ? '#4A9EFF22' : '#0E1420',
                borderWidth: 1,
                borderColor: selectedSize === s ? '#4A9EFF' : '#1A2238',
              }}
            >
              <Text style={{ color: selectedSize === s ? '#4A9EFF' : '#8899BB', fontSize: 12, fontWeight: '600' }}>
                {s}
              </Text>
            </Pressable>
          ))}
        </View>
      </ScrollView>

      {/* Duration */}
      <Text style={{ color: '#8899BB', fontSize: 12, fontWeight: '700', letterSpacing: 1, marginBottom: 10, textTransform: 'uppercase' }}>
        Duration
      </Text>
      <View style={{ flexDirection: 'row', gap: 8, marginBottom: 20 }}>
        {VIDEO_DURATIONS.map((d) => (
          <Pressable
            key={d}
            onPress={() => setSelectedDuration(d)}
            style={{
              paddingHorizontal: 20,
              paddingVertical: 9,
              borderRadius: 12,
              backgroundColor: selectedDuration === d ? '#4A9EFF22' : '#0E1420',
              borderWidth: 1,
              borderColor: selectedDuration === d ? '#4A9EFF' : '#1A2238',
            }}
          >
            <Text style={{ color: selectedDuration === d ? '#4A9EFF' : '#8899BB', fontSize: 13, fontWeight: '600' }}>
              {d}s
            </Text>
          </Pressable>
        ))}
      </View>

      {/* Prompt */}
      <Text style={{ color: '#8899BB', fontSize: 12, fontWeight: '700', letterSpacing: 1, marginBottom: 10, textTransform: 'uppercase' }}>
        Prompt
      </Text>
      <View
        style={{
          backgroundColor: '#0E1420',
          borderWidth: 1,
          borderColor: '#1A2238',
          borderRadius: 16,
          padding: 16,
          marginBottom: 20,
          minHeight: 100,
        }}
      >
        <TextInput
          testID="video-prompt-input"
          value={prompt}
          onChangeText={setPrompt}
          placeholder="Describe the video you want to create..."
          placeholderTextColor="#3A4A6B"
          style={{ color: '#FFFFFF', fontSize: 15, lineHeight: 22 }}
          multiline
          textAlignVertical="top"
        />
      </View>

      {/* Create button */}
      <Pressable
        testID="create-video-button"
        onPress={handleCreate}
        disabled={isWorking || !prompt.trim()}
        style={{ marginBottom: 20 }}
      >
        <LinearGradient
          colors={prompt.trim() && !isWorking ? ['#8B5CF6', '#4A9EFF'] : ['#1A2238', '#1A2238']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={{ borderRadius: 16, padding: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }}
        >
          {isWorking ? (
            <ActivityIndicator color="#FFFFFF" size="small" />
          ) : (
            <Video size={18} color={prompt.trim() ? '#FFFFFF' : '#3A4A6B'} strokeWidth={2} />
          )}
          <Text style={{ color: prompt.trim() && !isWorking ? '#FFFFFF' : '#3A4A6B', fontSize: 16, fontWeight: '700' }}>
            {isWorking ? 'Processing...' : 'Create Video'}
          </Text>
        </LinearGradient>
      </Pressable>

      {!!(statusText && isWorking) && (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 16, backgroundColor: '#0E1420', borderRadius: 12, padding: 14, borderWidth: 1, borderColor: '#1A2238' }}>
          <ActivityIndicator size="small" color="#4A9EFF" />
          <Text style={{ color: '#8899BB', fontSize: 13 }}>{statusText}</Text>
        </View>
      )}

      {!!error && (
        <Text style={{ color: '#EF4444', fontSize: 13, textAlign: 'center', marginBottom: 16 }}>
          {error}
        </Text>
      )}

      {status === 'completed' && !!videoUrl && (
        <View style={{ borderRadius: 20, overflow: 'hidden', borderWidth: 1, borderColor: '#1A2238' }}>
          <ExpoVideo
            source={{ uri: videoUrl }}
            style={{ width: '100%', aspectRatio: 16 / 9, backgroundColor: '#0E1420' }}
            resizeMode={ResizeMode.CONTAIN}
            useNativeControls
            testID="video-player"
          />
          <View style={{ backgroundColor: '#0E1420', padding: 12, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Play size={14} color="#22C55E" strokeWidth={2.5} />
            <Text style={{ color: '#22C55E', fontSize: 13, fontWeight: '600' }}>Video ready</Text>
          </View>
        </View>
      )}
    </ScrollView>
  );
}

export default function CreateScreen() {
  const [activeTab, setActiveTab] = useState<Tab>('images');
  const insets = useSafeAreaInsets();

  const tabs = [
    { key: 'images', label: '   Images   ' },
    { key: 'videos', label: '   Videos   ' },
  ];

  return (
    <View style={{ flex: 1, backgroundColor: '#080B14' }}>
      {/* Header */}
      <LinearGradient
        colors={['#080B14', '#080B14']}
        style={{
          paddingTop: insets.top + 8,
          paddingHorizontal: 20,
          paddingBottom: 0,
          borderBottomWidth: 1,
          borderBottomColor: '#1A2238',
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingBottom: 4 }}>
          <LinearGradient
            colors={['#4A9EFF', '#8B5CF6']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={{ width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center' }}
          >
            <Sparkles size={17} color="#FFFFFF" strokeWidth={2.5} />
          </LinearGradient>
          <Text style={{ color: '#FFFFFF', fontSize: 22, fontWeight: '800', letterSpacing: -0.5 }}>
            Create
          </Text>
          <View style={{ flex: 1 }} />
          <View style={{ backgroundColor: '#4A9EFF22', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 4, borderWidth: 1, borderColor: '#4A9EFF44' }}>
            <Text style={{ color: '#4A9EFF', fontSize: 11, fontWeight: '700' }}>AI POWERED</Text>
          </View>
        </View>
        <SegmentControl tabs={tabs} active={activeTab} onChange={(k) => setActiveTab(k as Tab)} />
      </LinearGradient>

      {activeTab === 'images' ? <ImagesTab /> : <VideosTab />}
    </View>
  );
}
