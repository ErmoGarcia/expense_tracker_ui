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
  Modal,
} from 'react-native';
import { useNavigation } from 'expo-router';
import { useHeaderHeight } from '@react-navigation/elements'
import { StatusBar } from 'expo-status-bar';
import { chatAPI } from '@/services/api';
import { ChatMessage, CreateChatResponse, ChatArtifact, Chat } from '@/types/api';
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
  
  const [currentChat, setCurrentChat] = useState<Chat | null>(null);
  const [chats, setChats] = useState<Chat[]>([]);
  const [messages, setMessages] = useState<ChatScreenMessage[]>([]);
  const [artifacts, setArtifacts] = useState<ChatArtifact[]>([]);
  const [sidebarVisible, setSidebarVisible] = useState(false);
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
      headerLeft: () => (
        <TouchableOpacity onPress={() => setSidebarVisible(true)} style={styles.headerButton}>
          <Ionicons name="menu" size={24} color={colors.text} />
        </TouchableOpacity>
      ),
    });
  }, [navigation, colors]);

  // Load chats on component mount
  useEffect(() => {
    const loadChatsOnMount = async () => {
      try {
        setIsLoading(true);
        console.log('🔄 Loading chats on mount...');
        
        const userChats = await chatAPI.getAllChats();
        console.log('📋 Loaded chats count:', userChats.length);
        console.log('📋 Chat IDs:', userChats.map(c => c.chat_id));
        setChats(userChats);

        if (userChats.length > 0) {
          // Select the latest chat (first in the list) 
          const latestChat = userChats[0];
          console.log('✅ Selecting latest chat:', latestChat.chat_id);
          setCurrentChat(latestChat);
          await loadChatMessages(latestChat.chat_id);
        } else {
          // No chats exist - currentChat remains null until user sends message
          console.log('� No existing chats found, currentChat will remain null');
          setCurrentChat(null);
          setMessages([]);
          setArtifacts([]);
        }
      } catch (error) {
        console.error('❌ Error loading chats on mount:', error);
        Alert.alert('Error', 'Failed to load chats. Please try again.');
      } finally {
        setIsLoading(false);
      }
    };

    loadChatsOnMount();
  }, []); // Empty dependency array - only run on mount

  const selectChat = async (chat: Chat) => {
    if (chat.chat_id === currentChat?.chat_id) {
      console.log('✅ Chat already selected, skipping:', chat.chat_id);
      return; // Already selected
    }
    
    console.log('🔄 Selecting chat:', chat.chat_id);
    setCurrentChat(chat);
    setSidebarVisible(false);
    await loadChatMessages(chat.chat_id);
  };

  const loadChatMessages = async (chatId: string) => {
    try {
      const messages = await chatAPI.getChatMessages(chatId);
      const formattedMessages: ChatScreenMessage[] = messages.map(msg => ({
        ...msg,
        isStreaming: false,
      }));
      setMessages(formattedMessages);
      // Note: We'll need to fetch artifacts separately or modify the API to include them
      setArtifacts([]); // For now, reset artifacts when loading existing chat
    } catch (error) {
      console.error('Error loading chat messages:', error);
      Alert.alert('Error', 'Failed to load chat messages.');
    }
  };

  const createNewChat = async () => {
    try {
      setIsLoading(true);
      console.log('🆕 Creating new chat...');
      const response: CreateChatResponse = await chatAPI.createChat();
      console.log('✅ New chat created with ID:', response.chat_id);
      
      // Create the new chat object
      const newChat: Chat = {
        chat_id: response.chat_id,
        created_at: new Date().toISOString(),
        user_id: undefined, // Will be set by backend if needed
      };
      
      console.log('🔄 Setting current chat to:', newChat.chat_id);
      // Update state
      setCurrentChat(newChat);
      setMessages([]);
      setArtifacts([]);
      
      // Refresh chat list to include the new chat
      console.log('🔄 Refreshing chat list...');
      await refreshChatList();
      console.log('✅ New chat creation complete');
    } catch (error) {
      console.error('❌ Error creating chat:', error);
      Alert.alert('Error', 'Failed to create chat. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const refreshChatList = async () => {
    try {
      console.log('🔄 Refreshing chat list...');
      const updatedChats = await chatAPI.getAllChats();
      console.log('📋 Updated chats count:', updatedChats.length);
      console.log('📋 Updated chat IDs:', updatedChats.map(c => c.chat_id));
      setChats(updatedChats);
    } catch (error) {
      console.error('❌ Error refreshing chat list:', error);
    }
  };

  const handleNewChat = async () => {
    setSidebarVisible(false);
    await createNewChat();
  };

  const sendMessage = async () => {
    if (!inputText.trim() || isSending) return;

    const messageToSend = inputText.trim();
    setIsSending(true);
    setInputText('');

    try {
      // If no current chat exists, create one first
      let chatToUse = currentChat;
      if (!chatToUse) {
        console.log('🆕 No current chat, creating new chat before sending message...');
        const response = await chatAPI.createChat();
        
        chatToUse = {
          chat_id: response.chat_id,
          created_at: new Date().toISOString(),
          user_id: undefined,
        };
        
        setCurrentChat(chatToUse);
        console.log('✅ Created new chat:', chatToUse.chat_id);
        
        // Refresh chat list to include the new chat
        await refreshChatList();
      }

      const userMessage: ChatScreenMessage = {
        message_id: `temp-user-${Date.now()}`,
        chat_id: chatToUse.chat_id,
        created_at: new Date().toISOString(),
        role: 'user',
        content: messageToSend,
        isStreaming: false,
      };

      // Immediately add user message to show responsiveness
      setMessages(prev => [...prev, userMessage]);

      // Add skeleton assistant message
      const skeletonMessage: ChatScreenMessage = {
        message_id: `temp-assistant-${Date.now()}`,
        chat_id: chatToUse.chat_id,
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

      const response = await chatAPI.sendMessage(chatToUse.chat_id, messageToSend);
      
      // Update messages with the complete conversation from the response
      const formattedMessages: ChatScreenMessage[] = response.messages.map(msg => ({
        ...msg,
        isStreaming: false,
      }));
      
      setMessages(formattedMessages);
      
      // Update artifacts
      setArtifacts(response.artifacts || []);
      
      // Scroll to bottom after messages are updated
      setTimeout(() => {
        flatListRef.current?.scrollToEnd({ animated: true });
      }, 100);
      
    } catch (error) {
      console.error('❌ Error sending message:', error);
      // Remove skeleton message on error and keep user message
      setMessages(prev => prev.filter(msg => msg.isStreaming));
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
                ${expenseData.amount.toFixed(2)}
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

  const renderChatItem = ({ item }: { item: Chat }) => {
    const isSelected = item.chat_id === currentChat?.chat_id;
    const chatDate = new Date(item.created_at);
    
    return (
      <TouchableOpacity
        style={[
          styles.chatItem,
          { 
            backgroundColor: isSelected ? colors.tint + '20' : 'transparent',
            borderLeftColor: isSelected ? colors.tint : 'transparent',
          }
        ]}
        onPress={() => selectChat(item)}
      >
        <View style={styles.chatItemContent}>
          <Text style={[styles.chatItemTitle, { color: colors.text }]}>
            Chat {chatDate.toLocaleDateString()}
          </Text>
          <Text style={[styles.chatItemDate, { color: colors.tabIconDefault }]}>
            {chatDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </Text>
        </View>
      </TouchableOpacity>
    );
  };

  const renderSidebar = () => (
    <Modal
      animationType="slide"
      transparent={true}
      visible={sidebarVisible}
      onRequestClose={() => setSidebarVisible(false)}
    >
      <View style={styles.sidebarOverlay}>
        <View style={[styles.sidebar, { backgroundColor: colors.background }]}>
          <View style={[styles.sidebarHeader, { borderBottomColor: colors.border }]}>
            <Text style={[styles.sidebarTitle, { color: colors.text }]}>Chats</Text>
            <TouchableOpacity 
              onPress={handleNewChat} 
              style={[styles.newChatButton, { backgroundColor: colors.card }]}
            >
              <Ionicons name="add" size={24} color={colors.tint} />
            </TouchableOpacity>
          </View>
          
          <FlatList
            data={chats}
            keyExtractor={(item) => item.chat_id}
            renderItem={renderChatItem}
            style={styles.chatList}
            showsVerticalScrollIndicator={false}
            ListEmptyComponent={
              <View style={styles.emptyChatList}>
                <Text style={[styles.emptyChatText, { color: colors.tabIconDefault }]}>
                  No chats yet
                </Text>
              </View>
            }
          />
        </View>
        
        <TouchableOpacity 
          style={styles.sidebarBackdrop} 
          onPress={() => setSidebarVisible(false)}
        />
      </View>
    </Modal>
  );

  if (isLoading) {
    return (
      <View style={[styles.container, styles.centered, { backgroundColor: colors.background }]}>
        <StatusBar style={colorScheme === 'dark' ? 'light' : 'dark'} />
        <Text style={{ color: colors.text }}>Loading chat...</Text>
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

      {renderSidebar()}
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
  sidebarOverlay: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  sidebarBackdrop: {
    flex: 1,
  },
  sidebar: {
    width: '80%',
    maxWidth: 300,
    height: '100%',
    paddingTop: 60, // Account for status bar
  },
  sidebarHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    borderBottomWidth: 1,
  },
  sidebarTitle: {
    fontSize: 18,
    fontWeight: '700',
  },
  newChatButton: {
    padding: 8,
    borderRadius: 24,
  },
  chatList: {
    flexGrow: 1,
    paddingHorizontal: 16,
    paddingTop: 8,
  },
  chatItem: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 12,
    marginBottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
  },
  chatItemContent: {
    flex: 1,
    justifyContent: 'center',
  },
  chatItemTitle: {
    fontSize: 16,
    fontWeight: '600',
  },
  chatItemDate: {
    fontSize: 14,
    fontWeight: '400',
  },
  emptyChatList: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 60,
  },
  emptyChatText: {
    fontSize: 16,
  },
  headerButton: {
    padding: 8,
    marginLeft: 8,
  },
});
