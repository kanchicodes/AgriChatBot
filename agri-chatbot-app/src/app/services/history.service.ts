import { Injectable, signal } from '@angular/core';

export interface Message {
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: Date;
  isStreaming?: boolean;
}

export interface Conversation {
  id: string;
  title: string;
  messages: Message[];
  createdAt: Date;
}

@Injectable({
  providedIn: 'root'
})
export class HistoryService {
  public conversations = signal<Conversation[]>([]);
  public activeConversationId = signal<string | null>(null);

  constructor() {
    this.loadHistory();
  }

  private loadHistory(): void {
    try {
      const data = localStorage.getItem('agri-chats');
      if (data) {
        const list = JSON.parse(data) as Conversation[];
        // Re-convert string dates to Date objects
        list.forEach(c => {
          c.createdAt = new Date(c.createdAt);
          c.messages.forEach(m => m.timestamp = new Date(m.timestamp));
        });
        this.conversations.set(list.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime()));
        if (list.length > 0) {
          this.activeConversationId.set(list[0].id);
        }
      }
    } catch (e) {
      console.error('Error loading chat history', e);
    }
  }

  private saveHistory(): void {
    try {
      localStorage.setItem('agri-chats', JSON.stringify(this.conversations()));
    } catch (e) {
      console.error('Error saving chat history', e);
    }
  }

  public getActiveConversation(): Conversation | undefined {
    const id = this.activeConversationId();
    if (!id) return undefined;
    return this.conversations().find(c => c.id === id);
  }

  public createNewConversation(initialMessage?: Message): Conversation {
    const newId = 'chat_' + Date.now();
    const newChat: Conversation = {
      id: newId,
      title: initialMessage ? this.generateTitle(initialMessage.content) : 'New Farm Advisory',
      messages: initialMessage ? [initialMessage] : [],
      createdAt: new Date()
    };

    this.conversations.update(chats => [newChat, ...chats]);
    this.activeConversationId.set(newId);
    this.saveHistory();
    return newChat;
  }

  public updateActiveConversation(messages: Message[]): void {
    const activeId = this.activeConversationId();
    if (!activeId) {
      this.createNewConversation();
      return;
    }

    this.conversations.update(chats => {
      return chats.map(c => {
        if (c.id === activeId) {
          // If the title is still the default and we now have messages, update it
          let title = c.title;
          if ((title === 'New Farm Advisory' || title === 'New Chat') && messages.length > 0) {
            // Find first user message for title
            const userMsg = messages.find(m => m.role === 'user');
            if (userMsg) {
              title = this.generateTitle(userMsg.content);
            }
          }
          return { ...c, messages: [...messages], title };
        }
        return c;
      });
    });

    this.saveHistory();
  }

  public deleteConversation(id: string): void {
    this.conversations.update(chats => chats.filter(c => c.id !== id));
    this.saveHistory();

    // If we deleted the active chat, select another one or reset
    if (this.activeConversationId() === id) {
      const remaining = this.conversations();
      if (remaining.length > 0) {
        this.activeConversationId.set(remaining[0].id);
      } else {
        this.activeConversationId.set(null);
      }
    }
  }

  public clearAll(): void {
    this.conversations.set([]);
    this.activeConversationId.set(null);
    this.saveHistory();
  }

  public selectConversation(id: string): void {
    this.activeConversationId.set(id);
  }

  private generateTitle(text: string): string {
    if (text.length <= 25) return text;
    // Get first few words
    const words = text.split(/\s+/).slice(0, 4).join(' ');
    return words.length > 22 ? words.substring(0, 22) + '...' : words + '...';
  }
}
