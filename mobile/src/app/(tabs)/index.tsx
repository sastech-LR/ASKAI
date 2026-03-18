import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  TextInput,
  FlatList,
  Pressable,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Settings, Send, Mic, Bot, Zap } from 'lucide-react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withSequence,
  withTiming,
  withDelay,
} from 'react-native-reanimated';
import { api } from '@/lib/api/api';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const MODELS = [
  { id: 'claude', name: 'Claude', color: '#FF6B35' },
  { id: 'gpt-5', name: 'GPT-5', color: '#10A37F' },
  { id: 'gpt-5.1', name: 'GPT-5.1', color: '#00A67E' },
  { id: 'gpt-5.2', name: 'GPT-5.2', color: '#0D9373' },
  { id: 'gpt-5-mini', name: 'GPT Mini', color: '#0D8A6A' },
  { id: 'gpt-5-nano', name: 'GPT Nano', color: '#0C7D60' },
  { id: 'gemini', name: 'Gemini', color: '#4285F4' },
  { id: 'grok', name: 'Grok', color: '#1DA1F2' },
  { id: 'grok-reasoning', name: 'Grok+', color: '#1991DC' },
];

const EMPTY_SUGGESTIONS = [
  { icon: '✍️', title: 'Write & Edit', desc: 'Essays, emails, code' },
  { icon: '🔍', title: 'Research', desc: 'Deep analysis & insights' },
  { icon: '💡', title: 'Brainstorm', desc: 'Ideas & strategies' },
  { icon: '🧮', title: 'Solve Problems', desc: 'Math, logic, reasoning' },
];

type Message = {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  model?: string;
};

function TypingDot({ delay }: { delay: number }) {
  const translateY = useSharedValue(0);

  useEffect(() => {
    translateY.value = withDelay(
      delay,
      withRepeat(
        withSequence(
          withTiming(-6, { duration: 300 }),
          withTiming(0, { duration: 300 })
        ),
        -1,
        false
      )
    );
  }, [delay, translateY]);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }],
  }));

  return (
    <Animated.View
      style={[animStyle, { width: 7, height: 7, borderRadius: 3.5, backgroundColor: '#4A9EFF', marginHorizontal: 2 }]}
    />
  );
}

function TypingIndicator() {
  return (
    <View className="flex-row items-end mb-4 px-4">
      <View
        style={{ backgroundColor: '#0E1420', borderColor: '#1A2238', borderWidth: 1 }}
        className="flex-row items-center px-4 py-3 rounded-2xl rounded-bl-sm"
      >
        <TypingDot delay={0} />
        <TypingDot delay={150} />
        <TypingDot delay={300} />
      </View>
    </View>
  );
}

function MessageBubble({ message }: { message: Message }) {
  const isUser = message.role === 'user';
  const model = MODELS.find((m) => m.id === message.model);

  return (
    <View className={`mb-3 px-4 ${isUser ? 'items-end' : 'items-start'}`}>
      {!isUser && !!model && (
        <View className="flex-row items-center mb-1 ml-1">
          <View
            style={{ backgroundColor: model.color + '22', borderColor: model.color + '44', borderWidth: 1 }}
            className="px-2 py-0.5 rounded-full flex-row items-center"
          >
            <Bot size={10} color={model.color} strokeWidth={2.5} />
            <Text style={{ color: model.color, fontSize: 10, fontWeight: '700', marginLeft: 3 }}>
              {model.name}
            </Text>
          </View>
        </View>
      )}
      <View
        style={
          isUser
            ? { backgroundColor: '#4A9EFF' }
            : { backgroundColor: '#0E1420', borderColor: '#1A2238', borderWidth: 1 }
        }
        className={`px-4 py-3 max-w-xs rounded-2xl ${isUser ? 'rounded-br-sm' : 'rounded-bl-sm'}`}
      >
        <Text
          style={{ color: isUser ? '#FFFFFF' : '#E2E8F0', fontSize: 15, lineHeight: 22 }}
        >
          {message.content}
        </Text>
      </View>
    </View>
  );
}

export default function ChatScreen() {
  const [selectedModel, setSelectedModel] = useState<string>('claude');
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputText, setInputText] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const flatListRef = useRef<FlatList>(null);
  const insets = useSafeAreaInsets();

  const selectedModelData = MODELS.find((m) => m.id === selectedModel);

  const sendMessage = useCallback(async () => {
    const text = inputText.trim();
    if (!text || isLoading) return;

    const userMsg: Message = {
      id: Date.now().toString(),
      role: 'user',
      content: text,
    };

    const updatedMessages = [...messages, userMsg];
    setMessages(updatedMessages);
    setInputText('');
    setIsLoading(true);
    setError(null);

    try {
      const conversationHistory = updatedMessages.map((m) => ({
        role: m.role,
        content: m.content,
      }));

      const result = await api.post<{ content: string; model: string }>('/api/chat', {
        model: selectedModel,
        messages: conversationHistory,
        systemPrompt: 'You are ASKAI, a helpful AI assistant.',
      });

      const assistantMsg: Message = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: result?.content ?? 'No response received.',
        model: selectedModel,
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } catch (e) {
      setError('Failed to get response. Please try again.');
    } finally {
      setIsLoading(false);
    }
  }, [inputText, isLoading, messages, selectedModel]);

  useEffect(() => {
    if (messages.length > 0) {
      setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 100);
    }
  }, [messages, isLoading]);

  const hasMessages = messages.length > 0;

  return (
    <View style={{ flex: 1, backgroundColor: '#080B14' }}>
      {/* Header */}
      <View
        style={{
          paddingTop: insets.top + 8,
          paddingHorizontal: 20,
          paddingBottom: 12,
          backgroundColor: '#080B14',
          borderBottomWidth: 1,
          borderBottomColor: '#1A2238',
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <View className="flex-row items-center">
          <LinearGradient
            colors={['#4A9EFF', '#00D4FF']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={{ width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center', marginRight: 10 }}
          >
            <Zap size={18} color="#FFFFFF" strokeWidth={2.5} fill="#FFFFFF" />
          </LinearGradient>
          <Text style={{ color: '#FFFFFF', fontSize: 22, fontWeight: '800', letterSpacing: -0.5 }}>
            ASKAI
          </Text>
        </View>
        <Pressable
          testID="settings-button"
          className="active:opacity-60"
          style={{ width: 38, height: 38, borderRadius: 12, backgroundColor: '#0E1420', borderWidth: 1, borderColor: '#1A2238', alignItems: 'center', justifyContent: 'center' }}
        >
          <Settings size={18} color="#8899BB" strokeWidth={2} />
        </Pressable>
      </View>

      {/* Model selector */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ flexGrow: 0, backgroundColor: '#080B14', borderBottomWidth: 1, borderBottomColor: '#1A2238' }}
        contentContainerStyle={{ paddingHorizontal: 16, paddingVertical: 10, gap: 8 }}
      >
        {MODELS.map((model) => {
          const isActive = selectedModel === model.id;
          return (
            <Pressable
              key={model.id}
              testID={`model-${model.id}`}
              onPress={() => setSelectedModel(model.id)}
              style={{
                paddingHorizontal: 14,
                paddingVertical: 6,
                borderRadius: 20,
                backgroundColor: isActive ? model.color + '22' : '#0E1420',
                borderWidth: 1,
                borderColor: isActive ? model.color : '#1A2238',
              }}
            >
              <Text style={{ color: isActive ? model.color : '#8899BB', fontSize: 13, fontWeight: '600' }}>
                {model.name}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={0}
      >
        {/* Empty state */}
        {!hasMessages ? (
          <ScrollView
            style={{ flex: 1 }}
            contentContainerStyle={{ flexGrow: 1, padding: 24, justifyContent: 'center' }}
            keyboardShouldPersistTaps="handled"
          >
            <View className="items-center mb-10">
              <LinearGradient
                colors={['#4A9EFF22', '#00D4FF11']}
                style={{ width: 80, height: 80, borderRadius: 24, alignItems: 'center', justifyContent: 'center', marginBottom: 16, borderWidth: 1, borderColor: '#4A9EFF33' }}
              >
                <Zap size={40} color="#4A9EFF" strokeWidth={2} />
              </LinearGradient>
              <Text style={{ color: '#FFFFFF', fontSize: 30, fontWeight: '800', letterSpacing: -1, marginBottom: 8 }}>
                ASKAI
              </Text>
              <Text style={{ color: '#8899BB', fontSize: 16, textAlign: 'center', lineHeight: 24 }}>
                Your AI hub. Every model.{'\n'}One conversation.
              </Text>
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
              {EMPTY_SUGGESTIONS.map((s) => (
                <View
                  key={s.title}
                  style={{
                    flex: 1,
                    minWidth: '45%',
                    backgroundColor: '#0E1420',
                    borderWidth: 1,
                    borderColor: '#1A2238',
                    borderRadius: 16,
                    padding: 14,
                  }}
                >
                  <Text style={{ fontSize: 22, marginBottom: 6 }}>{s.icon}</Text>
                  <Text style={{ color: '#FFFFFF', fontWeight: '700', fontSize: 14, marginBottom: 2 }}>{s.title}</Text>
                  <Text style={{ color: '#8899BB', fontSize: 12 }}>{s.desc}</Text>
                </View>
              ))}
            </View>
          </ScrollView>
        ) : (
          <FlatList
            ref={flatListRef}
            data={messages}
            keyExtractor={(item) => item.id}
            renderItem={({ item }) => <MessageBubble message={item} />}
            contentContainerStyle={{ paddingTop: 16, paddingBottom: 8 }}
            showsVerticalScrollIndicator={false}
            testID="messages-list"
            ListFooterComponent={isLoading ? <TypingIndicator /> : null}
          />
        )}

        {error ? (
          <Text style={{ color: '#EF4444', fontSize: 12, textAlign: 'center', paddingHorizontal: 16, paddingBottom: 4 }}>
            {error}
          </Text>
        ) : null}

        {/* Input area */}
        <View
          style={{
            backgroundColor: '#080B14',
            borderTopWidth: 1,
            borderTopColor: '#1A2238',
            paddingHorizontal: 16,
            paddingTop: 12,
            paddingBottom: insets.bottom + 12,
            flexDirection: 'row',
            alignItems: 'flex-end',
            gap: 10,
          }}
        >
          {!!selectedModelData && (
            <View
              style={{
                width: 34,
                height: 34,
                borderRadius: 10,
                backgroundColor: selectedModelData.color + '22',
                borderWidth: 1,
                borderColor: selectedModelData.color + '44',
                alignItems: 'center',
                justifyContent: 'center',
                marginBottom: 2,
              }}
            >
              <Bot size={16} color={selectedModelData.color} strokeWidth={2} />
            </View>
          )}
          <View
            style={{
              flex: 1,
              backgroundColor: '#0E1420',
              borderWidth: 1,
              borderColor: '#1A2238',
              borderRadius: 18,
              paddingHorizontal: 16,
              paddingTop: 10,
              paddingBottom: 10,
              minHeight: 44,
              maxHeight: 120,
            }}
          >
            <TextInput
              testID="chat-input"
              value={inputText}
              onChangeText={setInputText}
              placeholder="Message ASKAI..."
              placeholderTextColor="#3A4A6B"
              style={{ color: '#FFFFFF', fontSize: 15, lineHeight: 22 }}
              multiline
              returnKeyType="default"
              onSubmitEditing={Platform.OS === 'ios' ? undefined : sendMessage}
            />
          </View>
          <Pressable
            testID="send-button"
            onPress={sendMessage}
            disabled={!inputText.trim() || isLoading}
            style={{ marginBottom: 2 }}
          >
            <LinearGradient
              colors={inputText.trim() && !isLoading ? ['#4A9EFF', '#00D4FF'] : ['#1A2238', '#1A2238']}
              style={{ width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' }}
            >
              {isLoading ? (
                <ActivityIndicator size="small" color="#4A9EFF" />
              ) : (
                <Send size={18} color={inputText.trim() ? '#FFFFFF' : '#3A4A6B'} strokeWidth={2.5} />
              )}
            </LinearGradient>
          </Pressable>
          <Pressable
            testID="mic-button"
            className="active:opacity-60"
            style={{ marginBottom: 2, width: 44, height: 44, borderRadius: 14, backgroundColor: '#0E1420', borderWidth: 1, borderColor: '#1A2238', alignItems: 'center', justifyContent: 'center' }}
          >
            <Mic size={18} color="#8899BB" strokeWidth={2} />
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}
