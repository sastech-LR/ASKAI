import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  Pressable,
  ScrollView,
  ActivityIndicator,
  Switch,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Mic, Play, Pause, Music, AudioLines, Volume2, RefreshCw } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Audio } from 'expo-av';

type VoiceTab = 'tts' | 'music' | 'sfx' | 'voice';

const TTS_VOICES = [
  { id: '21m00Tcm4TlvDq8ikWAM', name: 'Rachel' },
  { id: 'pNInz6obpgDQGcFmaJgB', name: 'Adam' },
  { id: 'EXAVITQu4vr4xnSDxMaL', name: 'Bella' },
  { id: 'ErXwobaYiN019PkySvjV', name: 'Antoni' },
];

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

function AudioPlayer({ soundRef, isPlaying, onToggle }: { soundRef: React.MutableRefObject<Audio.Sound | null>; isPlaying: boolean; onToggle: () => void }) {
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#0E1420',
        borderRadius: 16,
        padding: 16,
        borderWidth: 1,
        borderColor: '#22C55E44',
        gap: 12,
        marginTop: 16,
      }}
    >
      <Pressable
        testID="audio-play-button"
        onPress={onToggle}
        style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: '#22C55E', alignItems: 'center', justifyContent: 'center' }}
      >
        {isPlaying ? (
          <Pause size={18} color="#FFFFFF" strokeWidth={2.5} fill="#FFFFFF" />
        ) : (
          <Play size={18} color="#FFFFFF" strokeWidth={2.5} fill="#FFFFFF" />
        )}
      </Pressable>
      <View style={{ flex: 1 }}>
        <Text style={{ color: '#22C55E', fontSize: 13, fontWeight: '700', marginBottom: 2 }}>Audio ready</Text>
        <View style={{ height: 3, backgroundColor: '#1A2238', borderRadius: 2 }}>
          <View style={{ width: isPlaying ? '60%' : '0%', height: '100%', backgroundColor: '#22C55E', borderRadius: 2 }} />
        </View>
      </View>
      <Volume2 size={18} color="#22C55E" strokeWidth={2} />
    </View>
  );
}

async function playAudioFromBlob(
  url: string,
  body: object,
  soundRef: React.MutableRefObject<Audio.Sound | null>,
  setIsPlaying: (v: boolean) => void
) {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const blob = await response.blob();
  return new Promise<void>((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = async () => {
      try {
        if (soundRef.current) {
          await soundRef.current.unloadAsync();
        }
        const { sound } = await Audio.Sound.createAsync(
          { uri: reader.result as string },
          { shouldPlay: true }
        );
        soundRef.current = sound;
        setIsPlaying(true);
        sound.setOnPlaybackStatusUpdate((status) => {
          if (status.isLoaded && status.didJustFinish) {
            setIsPlaying(false);
          }
        });
        resolve();
      } catch (e) {
        reject(e);
      }
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

function TTSTab() {
  const [selectedVoice, setSelectedVoice] = useState<string>(TTS_VOICES[0].id);
  const [text, setText] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [hasAudio, setHasAudio] = useState<boolean>(false);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const soundRef = useRef<Audio.Sound | null>(null);

  useEffect(() => {
    return () => {
      soundRef.current?.unloadAsync();
    };
  }, []);

  const handleGenerate = async () => {
    if (!text.trim()) return;
    setIsLoading(true);
    setError(null);
    setHasAudio(false);
    try {
      await Audio.setAudioModeAsync({ playsInSilentModeIOS: true });
      const baseUrl = process.env.EXPO_PUBLIC_BACKEND_URL!;
      await playAudioFromBlob(
        `${baseUrl}/api/voice/tts`,
        { text: text.trim(), voiceId: selectedVoice },
        soundRef,
        setIsPlaying
      );
      setHasAudio(true);
    } catch {
      setError('Failed to generate speech. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const togglePlay = async () => {
    if (!soundRef.current) return;
    if (isPlaying) {
      await soundRef.current.pauseAsync();
      setIsPlaying(false);
    } else {
      await soundRef.current.playAsync();
      setIsPlaying(true);
    }
  };

  return (
    <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 20, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
      <Text style={{ color: '#8899BB', fontSize: 12, fontWeight: '700', letterSpacing: 1, marginBottom: 10, textTransform: 'uppercase' }}>
        Voice
      </Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 20 }}>
        {TTS_VOICES.map((v) => (
          <Pressable
            key={v.id}
            onPress={() => setSelectedVoice(v.id)}
            style={{
              paddingHorizontal: 18,
              paddingVertical: 9,
              borderRadius: 12,
              backgroundColor: selectedVoice === v.id ? '#4A9EFF22' : '#0E1420',
              borderWidth: 1,
              borderColor: selectedVoice === v.id ? '#4A9EFF' : '#1A2238',
            }}
          >
            <Text style={{ color: selectedVoice === v.id ? '#4A9EFF' : '#8899BB', fontSize: 14, fontWeight: '600' }}>
              {v.name}
            </Text>
          </Pressable>
        ))}
      </View>

      <Text style={{ color: '#8899BB', fontSize: 12, fontWeight: '700', letterSpacing: 1, marginBottom: 10, textTransform: 'uppercase' }}>
        Text
      </Text>
      <View style={{ backgroundColor: '#0E1420', borderWidth: 1, borderColor: '#1A2238', borderRadius: 16, padding: 16, marginBottom: 20, minHeight: 120 }}>
        <TextInput
          testID="tts-text-input"
          value={text}
          onChangeText={setText}
          placeholder="Type or paste text to speak..."
          placeholderTextColor="#3A4A6B"
          style={{ color: '#FFFFFF', fontSize: 15, lineHeight: 22 }}
          multiline
          textAlignVertical="top"
        />
      </View>

      <Pressable testID="tts-generate-button" onPress={handleGenerate} disabled={isLoading || !text.trim()}>
        <LinearGradient
          colors={text.trim() && !isLoading ? ['#4A9EFF', '#00D4FF'] : ['#1A2238', '#1A2238']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={{ borderRadius: 16, padding: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }}
        >
          {isLoading ? <ActivityIndicator color="#FFFFFF" size="small" /> : <Volume2 size={18} color={text.trim() ? '#FFFFFF' : '#3A4A6B'} strokeWidth={2} />}
          <Text style={{ color: text.trim() && !isLoading ? '#FFFFFF' : '#3A4A6B', fontSize: 16, fontWeight: '700' }}>
            {isLoading ? 'Generating...' : 'Generate Speech'}
          </Text>
        </LinearGradient>
      </Pressable>

      {!!error && <Text style={{ color: '#EF4444', fontSize: 13, textAlign: 'center', marginTop: 12 }}>{error}</Text>}
      {!!hasAudio && <AudioPlayer soundRef={soundRef} isPlaying={isPlaying} onToggle={togglePlay} />}
    </ScrollView>
  );
}

function MusicTab() {
  const [prompt, setPrompt] = useState<string>('');
  const [duration, setDuration] = useState<number>(15);
  const [instrumental, setInstrumental] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [hasAudio, setHasAudio] = useState<boolean>(false);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const soundRef = useRef<Audio.Sound | null>(null);

  useEffect(() => {
    return () => { soundRef.current?.unloadAsync(); };
  }, []);

  const handleGenerate = async () => {
    if (!prompt.trim()) return;
    setIsLoading(true);
    setError(null);
    setHasAudio(false);
    try {
      await Audio.setAudioModeAsync({ playsInSilentModeIOS: true });
      const baseUrl = process.env.EXPO_PUBLIC_BACKEND_URL!;
      await playAudioFromBlob(
        `${baseUrl}/api/voice/music`,
        { prompt: prompt.trim(), duration, instrumental },
        soundRef,
        setIsPlaying
      );
      setHasAudio(true);
    } catch {
      setError('Failed to generate music. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const togglePlay = async () => {
    if (!soundRef.current) return;
    if (isPlaying) { await soundRef.current.pauseAsync(); setIsPlaying(false); }
    else { await soundRef.current.playAsync(); setIsPlaying(true); }
  };

  const durations = [5, 10, 15, 20, 25, 30];

  return (
    <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 20, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
      <Text style={{ color: '#8899BB', fontSize: 12, fontWeight: '700', letterSpacing: 1, marginBottom: 10, textTransform: 'uppercase' }}>Music Prompt</Text>
      <View style={{ backgroundColor: '#0E1420', borderWidth: 1, borderColor: '#1A2238', borderRadius: 16, padding: 16, marginBottom: 20, minHeight: 100 }}>
        <TextInput
          testID="music-prompt-input"
          value={prompt}
          onChangeText={setPrompt}
          placeholder="Describe the music you want to create..."
          placeholderTextColor="#3A4A6B"
          style={{ color: '#FFFFFF', fontSize: 15, lineHeight: 22 }}
          multiline
          textAlignVertical="top"
        />
      </View>

      <Text style={{ color: '#8899BB', fontSize: 12, fontWeight: '700', letterSpacing: 1, marginBottom: 10, textTransform: 'uppercase' }}>Duration: {duration}s</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0, marginBottom: 20 }}>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {durations.map((d) => (
            <Pressable
              key={d}
              onPress={() => setDuration(d)}
              style={{ paddingHorizontal: 16, paddingVertical: 8, borderRadius: 10, backgroundColor: duration === d ? '#4A9EFF22' : '#0E1420', borderWidth: 1, borderColor: duration === d ? '#4A9EFF' : '#1A2238' }}
            >
              <Text style={{ color: duration === d ? '#4A9EFF' : '#8899BB', fontSize: 13, fontWeight: '600' }}>{d}s</Text>
            </Pressable>
          ))}
        </View>
      </ScrollView>

      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#0E1420', borderRadius: 14, padding: 16, borderWidth: 1, borderColor: '#1A2238', marginBottom: 20 }}>
        <View>
          <Text style={{ color: '#FFFFFF', fontSize: 15, fontWeight: '600' }}>Instrumental</Text>
          <Text style={{ color: '#8899BB', fontSize: 12, marginTop: 2 }}>No vocals</Text>
        </View>
        <Switch
          value={instrumental}
          onValueChange={setInstrumental}
          trackColor={{ false: '#1A2238', true: '#4A9EFF44' }}
          thumbColor={instrumental ? '#4A9EFF' : '#3A4A6B'}
          testID="instrumental-toggle"
        />
      </View>

      <Pressable testID="music-generate-button" onPress={handleGenerate} disabled={isLoading || !prompt.trim()}>
        <LinearGradient
          colors={prompt.trim() && !isLoading ? ['#8B5CF6', '#4A9EFF'] : ['#1A2238', '#1A2238']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={{ borderRadius: 16, padding: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }}
        >
          {isLoading ? <ActivityIndicator color="#FFFFFF" size="small" /> : <Music size={18} color={prompt.trim() ? '#FFFFFF' : '#3A4A6B'} strokeWidth={2} />}
          <Text style={{ color: prompt.trim() && !isLoading ? '#FFFFFF' : '#3A4A6B', fontSize: 16, fontWeight: '700' }}>
            {isLoading ? 'Composing...' : 'Generate Music'}
          </Text>
        </LinearGradient>
      </Pressable>

      {!!error && <Text style={{ color: '#EF4444', fontSize: 13, textAlign: 'center', marginTop: 12 }}>{error}</Text>}
      {!!hasAudio && <AudioPlayer soundRef={soundRef} isPlaying={isPlaying} onToggle={togglePlay} />}
    </ScrollView>
  );
}

function SFXTab() {
  const [description, setDescription] = useState<string>('');
  const [duration, setDuration] = useState<string>('5');
  const [loop, setLoop] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [hasAudio, setHasAudio] = useState<boolean>(false);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const soundRef = useRef<Audio.Sound | null>(null);

  useEffect(() => {
    return () => { soundRef.current?.unloadAsync(); };
  }, []);

  const handleGenerate = async () => {
    if (!description.trim()) return;
    setIsLoading(true);
    setError(null);
    setHasAudio(false);
    try {
      await Audio.setAudioModeAsync({ playsInSilentModeIOS: true });
      const baseUrl = process.env.EXPO_PUBLIC_BACKEND_URL!;
      await playAudioFromBlob(
        `${baseUrl}/api/voice/sfx`,
        { description: description.trim(), duration: parseFloat(duration), loop },
        soundRef,
        setIsPlaying
      );
      setHasAudio(true);
    } catch {
      setError('Failed to generate sound effect. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const togglePlay = async () => {
    if (!soundRef.current) return;
    if (isPlaying) { await soundRef.current.pauseAsync(); setIsPlaying(false); }
    else { await soundRef.current.playAsync(); setIsPlaying(true); }
  };

  return (
    <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 20, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
      <Text style={{ color: '#8899BB', fontSize: 12, fontWeight: '700', letterSpacing: 1, marginBottom: 10, textTransform: 'uppercase' }}>Sound Description</Text>
      <View style={{ backgroundColor: '#0E1420', borderWidth: 1, borderColor: '#1A2238', borderRadius: 16, padding: 16, marginBottom: 20, minHeight: 100 }}>
        <TextInput
          testID="sfx-description-input"
          value={description}
          onChangeText={setDescription}
          placeholder="e.g. Thunder crack, door creaking, crowd cheering..."
          placeholderTextColor="#3A4A6B"
          style={{ color: '#FFFFFF', fontSize: 15, lineHeight: 22 }}
          multiline
          textAlignVertical="top"
        />
      </View>

      <Text style={{ color: '#8899BB', fontSize: 12, fontWeight: '700', letterSpacing: 1, marginBottom: 10, textTransform: 'uppercase' }}>Duration (seconds, 1–22)</Text>
      <View style={{ backgroundColor: '#0E1420', borderWidth: 1, borderColor: '#1A2238', borderRadius: 14, paddingHorizontal: 16, paddingVertical: 12, marginBottom: 20 }}>
        <TextInput
          testID="sfx-duration-input"
          value={duration}
          onChangeText={setDuration}
          placeholder="5"
          placeholderTextColor="#3A4A6B"
          style={{ color: '#FFFFFF', fontSize: 15 }}
          keyboardType="numeric"
        />
      </View>

      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#0E1420', borderRadius: 14, padding: 16, borderWidth: 1, borderColor: '#1A2238', marginBottom: 20 }}>
        <View>
          <Text style={{ color: '#FFFFFF', fontSize: 15, fontWeight: '600' }}>Loop</Text>
          <Text style={{ color: '#8899BB', fontSize: 12, marginTop: 2 }}>Repeat continuously</Text>
        </View>
        <Switch value={loop} onValueChange={setLoop} trackColor={{ false: '#1A2238', true: '#4A9EFF44' }} thumbColor={loop ? '#4A9EFF' : '#3A4A6B'} testID="loop-toggle" />
      </View>

      <Pressable testID="sfx-generate-button" onPress={handleGenerate} disabled={isLoading || !description.trim()}>
        <LinearGradient
          colors={description.trim() && !isLoading ? ['#00D4FF', '#4A9EFF'] : ['#1A2238', '#1A2238']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={{ borderRadius: 16, padding: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }}
        >
          {isLoading ? <ActivityIndicator color="#FFFFFF" size="small" /> : <AudioLines size={18} color={description.trim() ? '#FFFFFF' : '#3A4A6B'} strokeWidth={2} />}
          <Text style={{ color: description.trim() && !isLoading ? '#FFFFFF' : '#3A4A6B', fontSize: 16, fontWeight: '700' }}>
            {isLoading ? 'Generating...' : 'Generate SFX'}
          </Text>
        </LinearGradient>
      </Pressable>

      {!!error && <Text style={{ color: '#EF4444', fontSize: 13, textAlign: 'center', marginTop: 12 }}>{error}</Text>}
      {!!hasAudio && <AudioPlayer soundRef={soundRef} isPlaying={isPlaying} onToggle={togglePlay} />}
    </ScrollView>
  );
}

function VoiceChangerTab() {
  const [selectedVoice, setSelectedVoice] = useState<string>(TTS_VOICES[0].id);
  const [isRecording, setIsRecording] = useState<boolean>(false);
  const [recordingUri, setRecordingUri] = useState<string | null>(null);
  const [isConverting, setIsConverting] = useState<boolean>(false);
  const [hasAudio, setHasAudio] = useState<boolean>(false);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const recordingRef = useRef<Audio.Recording | null>(null);
  const soundRef = useRef<Audio.Sound | null>(null);

  useEffect(() => {
    return () => {
      recordingRef.current?.stopAndUnloadAsync();
      soundRef.current?.unloadAsync();
    };
  }, []);

  const startRecording = async () => {
    try {
      const { granted } = await Audio.requestPermissionsAsync();
      if (!granted) { setError('Microphone permission denied.'); return; }
      await Audio.setAudioModeAsync({ allowsRecordingIOS: true, playsInSilentModeIOS: true });
      const { recording } = await Audio.Recording.createAsync(Audio.RecordingOptionsPresets.HIGH_QUALITY);
      recordingRef.current = recording;
      setIsRecording(true);
      setError(null);
    } catch {
      setError('Failed to start recording.');
    }
  };

  const stopRecording = async () => {
    try {
      if (!recordingRef.current) return;
      await recordingRef.current.stopAndUnloadAsync();
      const uri = recordingRef.current.getURI();
      setRecordingUri(uri ?? null);
      recordingRef.current = null;
      setIsRecording(false);
    } catch {
      setError('Failed to stop recording.');
    }
  };

  const handleConvert = async () => {
    if (!recordingUri) return;
    setIsConverting(true);
    setError(null);
    setHasAudio(false);
    try {
      await Audio.setAudioModeAsync({ allowsRecordingIOS: false, playsInSilentModeIOS: true });
      const formData = new FormData();
      formData.append('audio', { uri: recordingUri, type: 'audio/m4a', name: 'recording.m4a' } as unknown as Blob);
      formData.append('voiceId', selectedVoice);

      const baseUrl = process.env.EXPO_PUBLIC_BACKEND_URL!;
      const response = await fetch(`${baseUrl}/api/voice/sts`, { method: 'POST', body: formData });
      const blob = await response.blob();

      await new Promise<void>((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = async () => {
          try {
            if (soundRef.current) await soundRef.current.unloadAsync();
            const { sound } = await Audio.Sound.createAsync({ uri: reader.result as string }, { shouldPlay: true });
            soundRef.current = sound;
            setIsPlaying(true);
            sound.setOnPlaybackStatusUpdate((status) => {
              if (status.isLoaded && status.didJustFinish) setIsPlaying(false);
            });
            resolve();
          } catch (e) { reject(e); }
        };
        reader.onerror = reject;
        reader.readAsDataURL(blob);
      });
      setHasAudio(true);
    } catch {
      setError('Failed to convert voice. Please try again.');
    } finally {
      setIsConverting(false);
    }
  };

  const togglePlay = async () => {
    if (!soundRef.current) return;
    if (isPlaying) { await soundRef.current.pauseAsync(); setIsPlaying(false); }
    else { await soundRef.current.playAsync(); setIsPlaying(true); }
  };

  return (
    <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 20, paddingBottom: 40 }}>
      <View style={{ backgroundColor: '#0E1420', borderRadius: 16, padding: 16, marginBottom: 20, borderWidth: 1, borderColor: '#1A2238' }}>
        <Text style={{ color: '#8899BB', fontSize: 13, lineHeight: 20 }}>
          Record your voice, then select a target voice to transform it into.
        </Text>
      </View>

      {/* Record button */}
      <View style={{ alignItems: 'center', marginBottom: 24 }}>
        <Pressable
          testID="record-button"
          onPress={isRecording ? stopRecording : startRecording}
          style={{ alignItems: 'center' }}
        >
          <LinearGradient
            colors={isRecording ? ['#EF4444', '#FF6B6B'] : ['#4A9EFF', '#00D4FF']}
            style={{ width: 80, height: 80, borderRadius: 40, alignItems: 'center', justifyContent: 'center', marginBottom: 10 }}
          >
            <Mic size={32} color="#FFFFFF" strokeWidth={2} />
          </LinearGradient>
          <Text style={{ color: isRecording ? '#EF4444' : '#4A9EFF', fontSize: 14, fontWeight: '700' }}>
            {isRecording ? 'Tap to Stop' : 'Tap to Record'}
          </Text>
        </Pressable>
        {!!recordingUri && !isRecording && (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10, backgroundColor: '#22C55E22', borderRadius: 10, paddingHorizontal: 14, paddingVertical: 7, borderWidth: 1, borderColor: '#22C55E44' }}>
            <RefreshCw size={13} color="#22C55E" strokeWidth={2.5} />
            <Text style={{ color: '#22C55E', fontSize: 12, fontWeight: '600' }}>Recording captured</Text>
          </View>
        )}
      </View>

      <Text style={{ color: '#8899BB', fontSize: 12, fontWeight: '700', letterSpacing: 1, marginBottom: 10, textTransform: 'uppercase' }}>
        Target Voice
      </Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 20 }}>
        {TTS_VOICES.map((v) => (
          <Pressable
            key={v.id}
            onPress={() => setSelectedVoice(v.id)}
            style={{ paddingHorizontal: 18, paddingVertical: 9, borderRadius: 12, backgroundColor: selectedVoice === v.id ? '#4A9EFF22' : '#0E1420', borderWidth: 1, borderColor: selectedVoice === v.id ? '#4A9EFF' : '#1A2238' }}
          >
            <Text style={{ color: selectedVoice === v.id ? '#4A9EFF' : '#8899BB', fontSize: 14, fontWeight: '600' }}>{v.name}</Text>
          </Pressable>
        ))}
      </View>

      <Pressable testID="convert-button" onPress={handleConvert} disabled={isConverting || !recordingUri}>
        <LinearGradient
          colors={recordingUri && !isConverting ? ['#FF6B35', '#4A9EFF'] : ['#1A2238', '#1A2238']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={{ borderRadius: 16, padding: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }}
        >
          {isConverting ? <ActivityIndicator color="#FFFFFF" size="small" /> : <Mic size={18} color={recordingUri ? '#FFFFFF' : '#3A4A6B'} strokeWidth={2} />}
          <Text style={{ color: recordingUri && !isConverting ? '#FFFFFF' : '#3A4A6B', fontSize: 16, fontWeight: '700' }}>
            {isConverting ? 'Converting...' : 'Convert Voice'}
          </Text>
        </LinearGradient>
      </Pressable>

      {!!error && <Text style={{ color: '#EF4444', fontSize: 13, textAlign: 'center', marginTop: 12 }}>{error}</Text>}
      {!!hasAudio && <AudioPlayer soundRef={soundRef} isPlaying={isPlaying} onToggle={togglePlay} />}
    </ScrollView>
  );
}

export default function VoiceScreen() {
  const [activeTab, setActiveTab] = useState<VoiceTab>('tts');
  const insets = useSafeAreaInsets();

  const tabs = [
    { key: 'tts', label: 'TTS' },
    { key: 'music', label: 'Music' },
    { key: 'sfx', label: 'SFX' },
    { key: 'voice', label: 'Voice Changer' },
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
          colors={['#4A9EFF', '#00D4FF']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{ width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center' }}
        >
          <Mic size={17} color="#FFFFFF" strokeWidth={2.5} />
        </LinearGradient>
        <Text style={{ color: '#FFFFFF', fontSize: 22, fontWeight: '800', letterSpacing: -0.5 }}>Voice</Text>
        <View style={{ flex: 1 }} />
        <View style={{ backgroundColor: '#00D4FF22', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 4, borderWidth: 1, borderColor: '#00D4FF44' }}>
          <Text style={{ color: '#00D4FF', fontSize: 11, fontWeight: '700' }}>ELEVENLABS</Text>
        </View>
      </View>

      <SegmentControl tabs={tabs} active={activeTab} onChange={(k) => setActiveTab(k as VoiceTab)} />

      {activeTab === 'tts' && <TTSTab />}
      {activeTab === 'music' && <MusicTab />}
      {activeTab === 'sfx' && <SFXTab />}
      {activeTab === 'voice' && <VoiceChangerTab />}
    </View>
  );
}
