import { Component, OnInit, OnDestroy, ViewChild, ElementRef, AfterViewChecked, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HistoryService, Message, Conversation } from '../../services/history.service';
import { OpenaiService } from '../../services/openai.service';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';

interface PresetOption {
  title: string;
  description: string;
  icon: string;
  query: string;
}

@Component({
  selector: 'app-chat',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './chat.component.html',
  styleUrl: './chat.component.css'
})
export class ChatComponent implements OnInit, AfterViewChecked, OnDestroy {
  @ViewChild('scrollContainer') private scrollContainer!: ElementRef;

  public userInput = '';
  public isLoading = signal<boolean>(false);
  public errorMsg = signal<string | null>(null);
  
  // Text to speech state
  public speechUtterance: SpeechSynthesisUtterance | null = null;
  public currentlyReadingMessage: Message | null = null;

  public presets: PresetOption[] = [
    {
      title: 'NPK Soil Amendments',
      description: 'Find target ratios and organic alternatives for soil enrichment.',
      icon: '🌱',
      query: 'How can I organically improve nitrogen-depleted sandy soil?'
    },
    {
      title: 'Pest Diagnosis',
      description: 'Get treatment recommendations for leaves with black spots.',
      icon: '🐛',
      query: 'How do I diagnose and treat early blight or yellow spots on tomato leaves?'
    },
    {
      title: 'Irrigation Setup',
      description: 'Compare drip vs sprinkler setups for optimal water retention.',
      icon: '💧',
      query: 'What is the best irrigation frequency and watering schedule for vegetable beds?'
    },
    {
      title: 'Crop Rotation Cycle',
      description: 'Plan a 4-year crop family sequence to balance nutrient depletion.',
      icon: '🔄',
      query: 'Can you recommend a 4-year crop rotation plan for a family garden?'
    }
  ];

  constructor(
    public historyService: HistoryService,
    private openaiService: OpenaiService,
    private sanitizer: DomSanitizer
  ) {}

  ngOnInit(): void {
    // If there is no active conversation and the list is empty, create an initial one
    if (!this.historyService.activeConversationId() && this.historyService.conversations().length === 0) {
      this.historyService.createNewConversation();
    }
  }

  ngAfterViewChecked(): void {
    this.scrollToBottom();
  }

  ngOnDestroy(): void {
    this.stopSpeaking();
  }

  public get activeConversation(): Conversation | undefined {
    return this.historyService.getActiveConversation();
  }

  public get messages(): Message[] {
    return this.activeConversation?.messages || [];
  }

  public scrollToBottom(): void {
    if (this.scrollContainer) {
      try {
        this.scrollContainer.nativeElement.scrollTop = this.scrollContainer.nativeElement.scrollHeight;
      } catch (err) {
        // Ignore scroll errors
      }
    }
  }

  public async sendMessage(overrideQuery?: string): Promise<void> {
    const textToSend = (overrideQuery || this.userInput).trim();
    if (!textToSend || this.isLoading()) return;

    this.userInput = '';
    this.errorMsg.set(null);
    this.isLoading.set(true);
    this.stopSpeaking();

    // Ensure we have a conversation
    let currentChat = this.activeConversation;
    const userMsg: Message = {
      role: 'user',
      content: textToSend,
      timestamp: new Date()
    };

    if (!currentChat) {
      currentChat = this.historyService.createNewConversation(userMsg);
    } else {
      const updatedMsgs = [...currentChat.messages, userMsg];
      this.historyService.updateActiveConversation(updatedMsgs);
    }

    // Add empty assistant streaming message placeholder
    const assistantMsg: Message = {
      role: 'assistant',
      content: '',
      timestamp: new Date(),
      isStreaming: true
    };
    
    let activeMessages = [...currentChat.messages, assistantMsg];
    this.historyService.updateActiveConversation(activeMessages);

    try {
      let responseBuffer = '';
      await this.openaiService.getResponseStream(
        currentChat.messages.filter(m => m.role !== 'system'), // filter out system to let service apply it
        (chunk) => {
          responseBuffer += chunk;
          // Update the streaming message content
          activeMessages[activeMessages.length - 1] = {
            ...assistantMsg,
            content: responseBuffer
          };
          this.historyService.updateActiveConversation(activeMessages);
        }
      );

      // Finish streaming state
      activeMessages[activeMessages.length - 1] = {
        ...assistantMsg,
        content: responseBuffer,
        isStreaming: false
      };
      this.historyService.updateActiveConversation(activeMessages);

    } catch (err: any) {
      console.error(err);
      this.errorMsg.set(err.message || 'An error occurred while fetching the response.');
      
      // Remove the failed placeholder message
      activeMessages.pop();
      this.historyService.updateActiveConversation(activeMessages);
    } finally {
      this.isLoading.set(false);
    }
  }

  public selectPreset(query: string): void {
    this.sendMessage(query);
  }

  public handleKeyDown(event: KeyboardEvent): void {
    // Send on Enter, insert newline on Shift + Enter
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      this.sendMessage();
    }
  }

  // Copy text utility
  public copyToClipboard(text: string): void {
    navigator.clipboard.writeText(text).then(
      () => {
        // Optional alert or toast can go here
      },
      (err) => {
        console.error('Could not copy text: ', err);
      }
    );
  }

  // Text to Speech
  public toggleSpeak(message: Message): void {
    if (this.currentlyReadingMessage === message) {
      this.stopSpeaking();
      return;
    }

    this.stopSpeaking();
    
    // Web Speech API check
    if ('speechSynthesis' in window) {
      this.currentlyReadingMessage = message;
      // Strip markdown tags from speech
      const plainText = message.content
        .replace(/[#*`|_\-]/g, ' ')
        .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
        .trim();

      this.speechUtterance = new SpeechSynthesisUtterance(plainText);
      
      this.speechUtterance.onend = () => {
        this.currentlyReadingMessage = null;
      };
      
      this.speechUtterance.onerror = () => {
        this.currentlyReadingMessage = null;
      };

      window.speechSynthesis.speak(this.speechUtterance);
    } else {
      alert('Text-to-speech is not supported in this browser.');
    }
  }

  private stopSpeaking(): void {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    this.currentlyReadingMessage = null;
    this.speechUtterance = null;
  }

  // Custom regex-based markdown formatter for HTML rendering
  public getParsedContent(content: string): SafeHtml {
    if (!content) return '';
    
    // Escape HTML tag markers for security
    let html = content
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
    
    // Code blocks: ```language ... ```
    html = html.replace(/```(?:[a-zA-Z]*)\n([\s\S]*?)```/g, '<pre class="code-block"><code>$1</code></pre>');
    
    // Inline code: `code`
    html = html.replace(/`([^`]+)`/g, '<code class="inline-code">$1</code>');
    
    // Headers: ### text, ## text, # text
    html = html.replace(/^### (.*?)$/gm, '<h4>$1</h4>');
    html = html.replace(/^## (.*?)$/gm, '<h3>$1</h3>');
    html = html.replace(/^# (.*?)$/gm, '<h2>$1</h2>');
    
    // Bold: **text**
    html = html.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    
    // Lists and Tables Line-by-Line parsing
    const lines = html.split('\n');
    let inList = false;
    let inTable = false;
    let tableRows: string[] = [];
    
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      
      // Bullets list: * item or - item
      if (line.startsWith('* ') || line.startsWith('- ')) {
        const itemContent = line.substring(2);
        let listContent = `<li>${itemContent}</li>`;
        if (!inList) {
          listContent = '<ul class="agri-list">' + listContent;
          inList = true;
        }
        lines[i] = listContent;
      } else {
        if (inList) {
          lines[i] = '</ul>' + lines[i];
          inList = false;
        }
      }
      
      // Table: starts with |
      if (line.startsWith('|')) {
        if (line.includes('---')) {
          lines[i] = ''; // skip divider line
          continue;
        }
        // Split cell contents
        const cells = line.split('|').map(c => c.trim()).filter((c, idx, arr) => idx > 0 && idx < arr.length - 1);
        const isHeader = !inTable;
        const cellTag = isHeader ? 'th' : 'td';
        const rowHTML = `<tr>${cells.map(c => `<${cellTag}>${c}</${cellTag}>`).join('')}</tr>`;
        
        if (!inTable) {
          tableRows.push('<div class="table-container"><table class="agri-table">');
          inTable = true;
        }
        tableRows.push(rowHTML);
        lines[i] = '';
      } else {
        if (inTable) {
          tableRows.push('</table></div>');
          lines[i] = tableRows.join('') + lines[i];
          tableRows = [];
          inTable = false;
        }
      }
    }
    
    let parsed = lines.join('\n');
    if (inList) parsed += '</ul>';
    if (inTable) parsed += '</table></div>';
    
    // Match paragraphs (double newlines)
    parsed = parsed.replace(/\n\n/g, '<p></p>');
    
    // Bypass Angular security sanitizer to inject HTML safely since we parsed and escaped it ourselves
    return this.sanitizer.bypassSecurityTrustHtml(parsed);
  }
}
