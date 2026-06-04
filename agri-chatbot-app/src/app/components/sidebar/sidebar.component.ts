import { Component, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HistoryService, Conversation } from '../../services/history.service';
import { OpenaiService, ModelOption } from '../../services/openai.service';

@Component({
  selector: 'app-sidebar',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './sidebar.component.html',
  styleUrl: './sidebar.component.css'
})
export class SidebarComponent implements OnInit {
  // Input models for settings
  public apiKeyInput = '';
  public selectedModelInput = 'gpt-4o-mini';
  public systemPromptInput = '';

  // UI state signals
  public showSettings = signal<boolean>(false);
  public showPromptCustomizer = signal<boolean>(false);
  public isApiKeyVisible = signal<boolean>(false);
  public showSaveAlert = signal<boolean>(false);

  constructor(
    public historyService: HistoryService,
    public openaiService: OpenaiService
  ) {}

  ngOnInit(): void {
    // Populate form fields from service settings
    this.apiKeyInput = this.openaiService.apiKey();
    this.selectedModelInput = this.openaiService.selectedModel();
    this.systemPromptInput = this.openaiService.systemPrompt();
  }

  public get conversations(): Conversation[] {
    return this.historyService.conversations();
  }

  public get activeConversationId(): string | null {
    return this.historyService.activeConversationId();
  }

  public selectConversation(id: string): void {
    this.historyService.selectConversation(id);
  }

  public startNewChat(): void {
    this.historyService.createNewConversation();
  }

  public deleteChat(id: string, event: MouseEvent): void {
    event.stopPropagation(); // Prevent selecting the chat when clicking delete
    this.historyService.deleteConversation(id);
  }

  public clearAllChats(): void {
    if (confirm('Are you sure you want to clear all conversations?')) {
      this.historyService.clearAll();
    }
  }

  public toggleSettings(): void {
    this.showSettings.update(val => !val);
  }

  public toggleApiKeyVisibility(): void {
    this.isApiKeyVisible.update(val => !val);
  }

  public togglePromptCustomizer(): void {
    this.showPromptCustomizer.update(val => !val);
  }

  public saveSettings(): void {
    this.openaiService.saveSettings(
      this.apiKeyInput,
      this.selectedModelInput,
      this.systemPromptInput
    );
    
    this.showSaveAlert.set(true);
    setTimeout(() => {
      this.showSaveAlert.set(false);
    }, 3000);
  }

  public getModels(): ModelOption[] {
    return this.openaiService.models;
  }
}
