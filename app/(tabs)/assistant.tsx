import React, { useState, useEffect, useRef, useLayoutEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Alert,
  Animated,
} from 'react-native';
import { useFocusEffect, useNavigation } from 'expo-router';
import { useHeaderHeight } from '@react-navigation/elements'
import { StatusBar } from 'expo-status-bar';
import { chatAPI } from '@/services/api';
import { ChatMessage, CreateChatResponse, ChatArtifact } from '@/types/api';
import { Colors } from '@/constants/Colors';
import { useColorScheme } from '@/hooks/useColorScheme';
import { IconSymbol } from '@/components/ui/IconSymbol';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';

interface ChatScreenMessage extends ChatMessage {
  isStreaming?: boolean;
}

// Animated skeleton component
const SkeletonLoader = ({ colors }: { colors: any }) => {
  const opacity = useRef(new Animated.Value(0.3)).current;

  useEffect(() => {
    const animate = () => {
      Animated.sequence([
        Animated.timing(opacity, {
          toValue: 0.7,
          duration: 800,
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 0.3,
          duration: 800,
          useNativeDriver: true,
        }),
      ]).start(() => animate());
    };
    
    animate();
    
    return () => opacity.stopAnimation();
  }, []);

  return (
    <View style={styles.skeletonContainer}>
      <Animated.View 
        style={[
          styles.skeletonLine, 
          { 
            backgroundColor: colors.tabIconDefault + '30',
            opacity 
          }
        ]} 
      />
      <Animated.View 
        style={[
          styles.skeletonLine, 
          styles.skeletonLineShort, 
          { 
            backgroundColor: colors.tabIconDefault + '30',
            opacity 
          }
        ]} 
      />
    </View>
  );
};

export default function AssistantScreen() {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];
  const navigation = useNavigation();
  const router = useRouter();
  const headerHeight = useHeaderHeight();
  
  const [chatId, setChatId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatScreenMessage[]>([]);
  const [artifacts, setArtifacts] = useState<ChatArtifact[]>([]);
  const [inputText, setInputText] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isSending, setIsSending] = useState(false);
  
  const flatListRef = useRef<FlatList>(null);

  // Set up navigation header
  useLayoutEffect(() => {
    navigation.setOptions({
      title: 'Assistant',
      headerShown: true,
      headerTitleAlign: 'center',
      headerStyle: {
        backgroundColor: colors.background,
      },
      headerTitleStyle: {
        color: colors.text,
        fontWeight: '600',
        fontSize: 20,
      },
    });
  }, [navigation, colors]);

  // Create chat when screen focuses
  useFocusEffect(
    React.useCallback(() => {
      createNewChat();
      
      return () => {
        // Cleanup on blur - no need for abort controller with simple API
      };
    }, [])
  );

  const createNewChat = async () => {
    try {
      setIsLoading(true);
      const response: CreateChatResponse = await chatAPI.createChat();
      setChatId(response.chat_id);
      setMessages([]);
      setArtifacts([]);
    } catch (error) {
      console.error('Error creating chat:', error);
      Alert.alert('Error', 'Failed to create chat. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const sendMessage = async () => {
    if (!inputText.trim() || !chatId || isSending) return;

    const messageToSend = inputText.trim();
    const userMessage: ChatScreenMessage = {
      message_id: `temp-user-${Date.now()}`,
      chat_id: chatId,
      created_at: new Date().toISOString(),
      role: 'user',
      content: messageToSend,
      isStreaming: false,
    };

    // Immediately add user message to show responsiveness
    setMessages(prev => [...prev, userMessage]);
    setInputText('');
    setIsSending(true);

    // Add skeleton assistant message
    const skeletonMessage: ChatScreenMessage = {
      message_id: `temp-assistant-${Date.now()}`,
      chat_id: chatId,
      created_at: new Date().toISOString(),
      role: 'assistant',
      content: '',
      isStreaming: true, // Use this to show skeleton
    };
    
    setMessages(prev => [...prev, skeletonMessage]);

    // Scroll to bottom to show new messages
    setTimeout(() => {
      flatListRef.current?.scrollToEnd({ animated: true });
    }, 100);

    try {
      const response = await chatAPI.sendMessage(chatId, messageToSend);
      
      // Update messages with the complete conversation from the response
      const formattedMessages: ChatScreenMessage[] = response.messages.map(msg => ({
        ...msg,
        isStreaming: false,
      }));
      
      setMessages(formattedMessages);
      
      // Update artifacts
      setArtifacts(response.artifacts || []);
      console.log('Artifacts:', response.artifacts);
      
      // Scroll to bottom after messages are updated
      setTimeout(() => {
        flatListRef.current?.scrollToEnd({ animated: true });
      }, 100);
      
    } catch (error) {
      console.error('Error sending message:', error);
      // Remove skeleton message on error and keep user message
      setMessages(prev => prev.filter(msg => msg.message_id !== skeletonMessage.message_id));
      Alert.alert('Error', 'Failed to send message. Please try again.');
    } finally {
      setIsSending(false);
    }
  };

  const getMessageArtifacts = (messageId: string): ChatArtifact[] => {
    return artifacts.filter(artifact => artifact.message_id === messageId);
  };

  const handleArtifactPress = (artifact: ChatArtifact) => {
    router.push({
      pathname: '/artifact/[id]',
      params: {
        id: artifact.artifact_id,
        artifact: JSON.stringify(artifact),
      },
    });
  };

  const renderArtifact = (artifact: ChatArtifact) => {
    if (artifact.artifact_type === 'expense_draft') {
      const expenseData = artifact.data;
      return (
        <TouchableOpacity
          key={artifact.artifact_id}
          style={[styles.artifactContainer, { backgroundColor: colors.card, borderColor: colors.border }]}
          onPress={() => handleArtifactPress(artifact)}
        >
          <View style={styles.artifactHeader}>
            <Ionicons name="receipt-outline" size={20} color={colors.tint} />
            <Text style={[styles.artifactTitle, { color: colors.text }]}>
              Expense Draft
            </Text>
            <Ionicons name="chevron-forward" size={16} color={colors.tabIconDefault} />
          </View>
          <View style={styles.artifactContent}>
            <Text style={[styles.artifactDescription, { color: colors.text }]}>
              {expenseData.description}
            </Text>
            <View style={styles.artifactDetails}>
              <Text style={[styles.artifactAmount, { color: colors.tint }]}>
                {/* ${expenseData.amount.toFixed(2)} */}
                ${expenseData.amount}
              </Text>
              {expenseData.category_name && (
                <Text style={[styles.artifactCategory, { color: colors.tabIconDefault }]}>
                  {expenseData.category_name}
                </Text>
              )}
            </View>
          </View>
        </TouchableOpacity>
      );
    }
    return null;
  };

  const renderMessage = ({ item }: { item: ChatScreenMessage }) => {
    const isUser = item.role === 'user';
    const isLoading = item.isStreaming && !item.content;
    const messageArtifacts = getMessageArtifacts(item.message_id);
    
    return (
      <View style={[
        styles.messageContainer,
        isUser ? styles.userMessage : styles.assistantMessage
      ]}>
        <View style={[
          styles.messageBubble,
          {
            backgroundColor: isUser ? colors.tint : colors.card,
            alignSelf: isUser ? 'flex-end' : 'flex-start',
          }
        ]}>
          {isLoading ? (
            <SkeletonLoader colors={colors} />
          ) : (
            <Text style={[
              styles.messageText,
              { color: isUser ? colors.background : colors.text }
            ]}>
              {item.content}
            </Text>
          )}
        </View>
        
        {/* Render artifacts below the message */}
        {!isUser && !isLoading && messageArtifacts.length > 0 && (
          <View style={styles.artifactsContainer}>
            {messageArtifacts.map(artifact => renderArtifact(artifact))}
          </View>
        )}
      </View>
    );
  };

  if (isLoading) {
    return (
      <View style={[styles.container, styles.centered, { backgroundColor: colors.background }]}>
        <StatusBar style={colorScheme === 'dark' ? 'light' : 'dark'} />
        <Text style={{ color: colors.text }}>Creating new chat...</Text>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView 
      style={[styles.container, { backgroundColor: colors.background }]}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={headerHeight}
    >
      <StatusBar style={colorScheme === 'dark' ? 'light' : 'dark'} />
      
      <FlatList
        ref={flatListRef}
        data={messages}
        keyExtractor={(item) => item.message_id}
        renderItem={renderMessage}
        style={styles.messagesList}
        contentContainerStyle={styles.messagesContent}
        onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: true })}
        onLayout={() => flatListRef.current?.scrollToEnd({ animated: false })}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <IconSymbol size={48} name="message.fill" color={colors.tabIconDefault} />
            <Text style={[styles.emptyText, { color: colors.tabIconDefault }]}>
              Start a conversation with your AI assistant
            </Text>
          </View>
        }
      />
      
      <View style={[styles.inputContainer, { backgroundColor: colors.card, borderTopColor: colors.border }]}>
        <TextInput
          style={[styles.textInput, { 
            backgroundColor: colors.background,
            borderColor: colors.border,
            color: colors.text 
          }]}
          value={inputText}
          onChangeText={setInputText}
          placeholder="Type your message..."
          placeholderTextColor={colors.tabIconDefault}
          multiline
          maxLength={1000}
          editable={!isSending}
        />
        <TouchableOpacity
          style={[
            styles.sendButton,
            { 
              backgroundColor: inputText.trim() && !isSending ? colors.tint : colors.tabIconDefault,
            }
          ]}
          onPress={sendMessage}
          disabled={!inputText.trim() || isSending}
        >
          <Ionicons 
            size={24} 
            name={isSending ? "hourglass-outline" : "arrow-up"} 
            color={colors.background}
          />
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  centered: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  messagesContent: {
    padding: 16,
    flexGrow: 1,
    paddingBottom: 8,
  },
  messagesList: {
    flexGrow: 1,
  },
  messageContainer: {
    marginVertical: 4,
  },
  userMessage: {
    alignItems: 'flex-end',
  },
  assistantMessage: {
    alignItems: 'flex-start',
  },
  messageBubble: {
    maxWidth: '80%',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 20,
    flexDirection: 'row',
    alignItems: 'flex-end',
  },
  messageText: {
    fontSize: 16,
    lineHeight: 22,
    flex: 1,
  },
  inputContainer: {
    flexDirection: 'row',
    padding: 16,
    alignItems: 'flex-end',
    borderTopWidth: 1,
  },
  textInput: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 24,
    paddingHorizontal: 16,
    paddingVertical: 12,
    marginRight: 12,
    maxHeight: 100,
    fontSize: 16,
  },
  sendButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 60,
  },
  emptyText: {
    fontSize: 16,
    marginTop: 16,
    textAlign: 'center',
  },
  skeletonContainer: {
    width: '100%',
  },
  skeletonLine: {
    height: 16,
    borderRadius: 8,
    marginVertical: 2,
  },
  skeletonLineShort: {
    width: '60%',
  },
  artifactsContainer: {
    marginTop: 8,
    width: '80%', // Changed from maxWidth to width
    alignSelf: 'flex-start',
    // Removed flexGrow: 1 as it's not needed here
  },
  artifactContainer: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    marginBottom: 8,
    width: '100%', // Ensure full width of parent
  },
  artifactHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  artifactTitle: {
    fontSize: 14,
    fontWeight: '600',
    marginLeft: 8,
    flex: 1,
  },
  artifactContent: {
    gap: 6,
  },
  artifactDescription: {
    fontSize: 14,
    fontWeight: '500',
  },
  artifactDetails: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  artifactAmount: {
    fontSize: 16,
    fontWeight: '700',
  },
  artifactCategory: {
    fontSize: 12,
    fontStyle: 'italic',
  },
});
