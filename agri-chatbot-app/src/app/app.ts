import { Component } from '@angular/core';
import { HeaderComponent } from './components/header/header.component';
import { SidebarComponent } from './components/sidebar/sidebar.component';
import { ChatComponent } from './components/chat/chat.component';
import { AssistantWidgetsComponent } from './components/assistant-widgets/assistant-widgets.component';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [
    HeaderComponent,
    SidebarComponent,
    ChatComponent,
    AssistantWidgetsComponent
  ],
  templateUrl: './app.html',
  styleUrl: './app.css'
})
export class App {
  // Main app root component
}
