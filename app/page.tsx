'use client'

import { useState, useEffect, useRef } from 'react'
import { MessageCircle, X, Send, Minimize2, Copy, ThumbsUp, ThumbsDown, Loader } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import { ScrollArea } from '@/components/ui/scroll-area'

interface Message {
  id: string
  role: 'user' | 'assistant'
  content: string
  timestamp: Date
  suggestedQuestions?: string[]
  sources?: string[]
  confidence?: number
  responseType?: string
}

interface ChatState {
  messages: Message[]
  isOpen: boolean
  isLoading: boolean
  error: string | null
  sessionId: string
}

export default function HomePage() {
  const [chatState, setChatState] = useState<ChatState>({
    messages: [],
    isOpen: false,
    isLoading: false,
    error: null,
    sessionId: '',
  })

  const [inputValue, setInputValue] = useState('')
  const [isMobile, setIsMobile] = useState(false)
  const scrollRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  // Initialize session
  useEffect(() => {
    const sessionId = `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
    setChatState(prev => ({ ...prev, sessionId }))

    // Load persisted messages from localStorage
    const savedMessages = localStorage.getItem('lyzr_chat_messages')
    if (savedMessages) {
      try {
        const parsed = JSON.parse(savedMessages)
        setChatState(prev => ({
          ...prev,
          messages: parsed.map((msg: any) => ({
            ...msg,
            timestamp: new Date(msg.timestamp),
          })),
        }))
      } catch (e) {
        console.error('Failed to load chat history:', e)
      }
    }
  }, [])

  // Check mobile
  useEffect(() => {
    const checkMobile = () => setIsMobile(window.innerWidth < 768)
    checkMobile()
    window.addEventListener('resize', checkMobile)
    return () => window.removeEventListener('resize', checkMobile)
  }, [])

  // Auto-scroll to bottom
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [chatState.messages])

  // Persist messages
  useEffect(() => {
    if (chatState.messages.length > 0) {
      localStorage.setItem('lyzr_chat_messages', JSON.stringify(chatState.messages))
    }
  }, [chatState.messages])

  const sendMessage = async (message: string) => {
    if (!message.trim() || chatState.isLoading) return

    const userMessage: Message = {
      id: `msg_${Date.now()}`,
      role: 'user',
      content: message,
      timestamp: new Date(),
    }

    setChatState(prev => ({
      ...prev,
      messages: [...prev.messages, userMessage],
      isLoading: true,
      error: null,
    }))

    setInputValue('')

    try {
      const response = await fetch('/api/agent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message,
          agent_id: '6900fe7e0c12dba4cbb7d87b',
          session_id: chatState.sessionId,
          user_id: 'lyzr_chatbot_user',
        }),
      })

      if (!response.ok) {
        throw new Error('Failed to get response')
      }

      const data = await response.json()

      // Extract response content - handle both string and object responses
      let responseContent = 'I could not generate a response. Please try again.'
      let suggestedQuestions: string[] = []
      let sources: string[] = []
      let confidence: number | undefined
      let responseType: string | undefined

      if (data.response) {
        if (typeof data.response === 'string') {
          responseContent = data.response
        } else if (typeof data.response === 'object') {
          // Handle object response
          responseContent = data.response.response || data.response.answer || data.response.text || JSON.stringify(data.response)
          suggestedQuestions = data.response.suggested_questions || data.response.follow_ups || []
          sources = data.response.sources || []
          confidence = data.response.confidence
          responseType = data.response.response_type || data.response.type
        }
      }

      const assistantMessage: Message = {
        id: `msg_${Date.now()}_${Math.random()}`,
        role: 'assistant',
        content: responseContent,
        timestamp: new Date(),
        suggestedQuestions,
        sources,
        confidence,
        responseType,
      }

      setChatState(prev => ({
        ...prev,
        messages: [...prev.messages, assistantMessage],
        isLoading: false,
      }))
    } catch (error) {
      console.error('Chat error:', error)
      setChatState(prev => ({
        ...prev,
        isLoading: false,
        error: 'Unable to process your question. Please try again.',
      }))
    }
  }

  const handleSend = () => {
    sendMessage(inputValue)
  }

  const handleKeyPress = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  const toggleChat = () => {
    setChatState(prev => ({ ...prev, isOpen: !prev.isOpen }))
    if (!chatState.isOpen) {
      setTimeout(() => inputRef.current?.focus(), 100)
    }
  }

  const clearChat = () => {
    setChatState(prev => ({
      ...prev,
      messages: [],
    }))
    localStorage.removeItem('lyzr_chat_messages')
  }

  const copyMessage = (content: string) => {
    navigator.clipboard.writeText(content)
  }

  const retryLastMessage = () => {
    const lastUserMessage = [...chatState.messages]
      .reverse()
      .find(msg => msg.role === 'user')

    if (lastUserMessage) {
      setChatState(prev => ({
        ...prev,
        error: null,
      }))
      sendMessage(lastUserMessage.content)
    }
  }

  // Chat Panel Content
  const ChatPanel = () => (
    <div className="flex flex-col h-full bg-white">
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b border-gray-200 bg-gradient-to-r from-blue-500 to-purple-500">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-full bg-white flex items-center justify-center">
            <MessageCircle className="w-5 h-5 text-blue-500" />
          </div>
          <div>
            <h2 className="font-semibold text-white text-sm">Lyzr Assistant</h2>
            <p className="text-xs text-blue-50">Always here to help</p>
          </div>
        </div>
        <div className="flex gap-2">
          {!isMobile && (
            <Button
              variant="ghost"
              size="sm"
              onClick={toggleChat}
              className="hover:bg-blue-600 text-white"
            >
              <Minimize2 className="w-4 h-4" />
            </Button>
          )}
          <Button
            variant="ghost"
            size="sm"
            onClick={toggleChat}
            className="hover:bg-blue-600 text-white"
          >
            <X className="w-4 h-4" />
          </Button>
        </div>
      </div>

      {/* Messages Area */}
      <ScrollArea className="flex-1 p-4">
        <div ref={scrollRef} className="flex flex-col gap-4">
          {chatState.messages.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-40 text-center text-gray-500">
              <MessageCircle className="w-12 h-12 mb-2 text-gray-300" />
              <p className="text-sm font-medium">Start a conversation</p>
              <p className="text-xs mt-1">Ask me anything about Lyzr</p>
            </div>
          ) : (
            chatState.messages.map(message => (
              <div
                key={message.id}
                className={`flex ${
                  message.role === 'user' ? 'justify-end' : 'justify-start'
                }`}
              >
                <div
                  className={`max-w-xs lg:max-w-sm px-4 py-3 rounded-lg ${
                    message.role === 'user'
                      ? 'bg-blue-500 text-white rounded-br-none'
                      : 'bg-gray-100 text-gray-900 rounded-bl-none'
                  }`}
                >
                  <p className="text-sm whitespace-pre-wrap break-words">
                    {message.content}
                  </p>

                  {/* Links from content */}
                  {message.role === 'assistant' && message.content.includes('http') && (
                    <div className="mt-3 pt-3 border-t border-gray-300 space-y-2">
                      {extractLinks(message.content).map((link, idx) => (
                        <a
                          key={idx}
                          href={link.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="block p-2 bg-white rounded border border-gray-200 hover:border-blue-300 hover:bg-blue-50 transition-colors text-xs text-blue-600"
                        >
                          <div className="font-medium truncate">{link.text}</div>
                          <div className="text-gray-500 truncate text-xs">
                            {link.url}
                          </div>
                        </a>
                      ))}
                    </div>
                  )}

                  {/* Suggested Questions */}
                  {message.role === 'assistant' &&
                    message.suggestedQuestions &&
                    message.suggestedQuestions.length > 0 && (
                      <div className="mt-3 pt-3 border-t border-gray-300 space-y-2">
                        <p className="text-xs font-medium text-gray-600">
                          Suggested questions:
                        </p>
                        {message.suggestedQuestions.map((q, idx) => (
                          <button
                            key={idx}
                            onClick={() => sendMessage(q)}
                            className="block w-full text-left p-2 bg-blue-50 rounded border border-blue-200 hover:bg-blue-100 transition-colors text-xs text-blue-700 truncate"
                          >
                            {q}
                          </button>
                        ))}
                      </div>
                    )}

                  {/* Message Actions */}
                  {message.role === 'assistant' && (
                    <div className="flex gap-2 mt-2 pt-2 border-t border-gray-300">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => copyMessage(message.content)}
                        className="h-6 w-6 p-0 text-gray-600 hover:text-gray-900"
                      >
                        <Copy className="w-3 h-3" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-6 w-6 p-0 text-gray-600 hover:text-green-600"
                      >
                        <ThumbsUp className="w-3 h-3" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-6 w-6 p-0 text-gray-600 hover:text-red-600"
                      >
                        <ThumbsDown className="w-3 h-3" />
                      </Button>
                    </div>
                  )}

                  <p className="text-xs mt-2 opacity-70">
                    {message.timestamp.toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </p>
                </div>
              </div>
            ))
          )}

          {/* Typing Indicator */}
          {chatState.isLoading && (
            <div className="flex justify-start">
              <div className="bg-gray-100 text-gray-900 px-4 py-3 rounded-lg rounded-bl-none">
                <div className="flex gap-1">
                  <div className="w-2 h-2 bg-gray-600 rounded-full animate-bounce"></div>
                  <div className="w-2 h-2 bg-gray-600 rounded-full animate-bounce delay-100"></div>
                  <div className="w-2 h-2 bg-gray-600 rounded-full animate-bounce delay-200"></div>
                </div>
              </div>
            </div>
          )}

          {/* Error State */}
          {chatState.error && (
            <div className="flex justify-center">
              <Card className="bg-red-50 border-red-200 p-3 max-w-xs">
                <p className="text-sm text-red-700 mb-2">{chatState.error}</p>
                <Button
                  size="sm"
                  onClick={retryLastMessage}
                  className="w-full bg-red-600 hover:bg-red-700 text-white text-xs"
                >
                  Try Again
                </Button>
              </Card>
            </div>
          )}
        </div>
      </ScrollArea>

      <Separator />

      {/* Input Area */}
      <div className="p-4 bg-gray-50">
        <div className="flex gap-2">
          <Input
            ref={inputRef}
            type="text"
            placeholder="Ask about Lyzr..."
            value={inputValue}
            onChange={e => setInputValue(e.target.value)}
            onKeyPress={handleKeyPress}
            disabled={chatState.isLoading}
            className="flex-1 rounded-full bg-white border-gray-300 focus:border-blue-500 focus:ring-blue-500 text-sm"
          />
          <Button
            onClick={handleSend}
            disabled={chatState.isLoading || !inputValue.trim()}
            className="rounded-full bg-blue-500 hover:bg-blue-600 text-white w-10 h-10 p-0 flex items-center justify-center"
          >
            {chatState.isLoading ? (
              <Loader className="w-4 h-4 animate-spin" />
            ) : (
              <Send className="w-4 h-4" />
            )}
          </Button>
        </div>
        {chatState.messages.length > 0 && (
          <button
            onClick={clearChat}
            className="w-full mt-2 text-xs text-gray-600 hover:text-gray-900 py-1"
          >
            Clear conversation
          </button>
        )}
      </div>
    </div>
  )

  // Desktop view
  if (!isMobile && chatState.isOpen) {
    return (
      <div className="fixed inset-0 bg-black/20 z-50 flex justify-end">
        <div className="w-96 h-full bg-white shadow-2xl rounded-l-xl overflow-hidden">
          <ChatPanel />
        </div>
      </div>
    )
  }

  // Mobile view - full screen modal
  if (isMobile && chatState.isOpen) {
    return (
      <div className="fixed inset-0 bg-white z-50 flex flex-col">
        <ChatPanel />
      </div>
    )
  }

  // Floating button
  return (
    <div className="fixed bottom-6 right-6 z-40">
      <button
        onClick={toggleChat}
        className="w-14 h-14 rounded-full bg-gradient-to-r from-blue-500 to-purple-500 text-white shadow-lg hover:shadow-xl hover:scale-110 transition-all duration-200 flex items-center justify-center group relative"
        title="Chat with Lyzr Assistant"
      >
        <MessageCircle className="w-6 h-6" />
        <div className="absolute bottom-16 right-0 bg-gray-900 text-white text-xs py-1 px-3 rounded whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity">
          Chat with us
        </div>
      </button>
    </div>
  )
}

// Helper function to extract links from text
function extractLinks(text: string) {
  const urlRegex = /(https?:\/\/[^\s]+)/g
  const matches = text.match(urlRegex) || []

  return matches.map(url => ({
    url,
    text: new URL(url).hostname.replace('www.', ''),
  }))
}
