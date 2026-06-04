import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ThemeService } from '../../services/theme.service';
import { OpenaiService } from '../../services/openai.service';

@Component({
  selector: 'app-header',
  standalone: true,
  imports: [CommonModule],
  template: `
    <header class="app-header">
      <div class="header-left">
        <div class="logo-container">
          <svg class="logo-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 3.58 1 9.8a7 7 0 0 1-9 8.2Z"/>
            <path d="M9 22v-4h-4v-4H2"/>
          </svg>
          <span class="logo-text">AgriChat <span class="logo-subtext">Advisor</span></span>
        </div>
      </div>

      <div class="header-right">
        <!-- Status indicator -->
        <div class="status-badge" [ngClass]="{'active': isAiActive(), 'offline': !isAiActive()}">
          <span class="status-dot"></span>
          <span class="status-label">{{ isAiActive() ? 'OpenAI Engine Active' : 'Offline Sandbox' }}</span>
        </div>

        <!-- Theme toggler -->
        <button class="icon-btn theme-toggle-btn" (click)="toggleTheme()" aria-label="Toggle theme">
          <svg *ngIf="isDark()" class="icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="12" cy="12" r="4"/>
            <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/>
          </svg>
          <svg *ngIf="!isDark()" class="icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>
          </svg>
        </button>
      </div>
    </header>
  `,
  styles: [`
    .app-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 0.75rem 1.5rem;
      background: var(--bg-header);
      backdrop-filter: blur(10px);
      border-bottom: 1px solid var(--border-color);
      height: 70px;
      box-sizing: border-box;
      z-index: 10;
      transition: background 0.3s ease, border-color 0.3s ease;
    }

    .header-left {
      display: flex;
      align-items: center;
    }

    .logo-container {
      display: flex;
      align-items: center;
      gap: 0.5rem;
    }

    .logo-icon {
      width: 28px;
      height: 28px;
      color: var(--accent-primary);
      filter: drop-shadow(0 0 8px rgba(45, 106, 79, 0.3));
      animation: sway 6s ease-in-out infinite alternate;
    }

    .logo-text {
      font-family: 'Playfair Display', serif;
      font-size: 1.4rem;
      font-weight: 700;
      color: var(--text-heading);
      letter-spacing: -0.5px;
    }

    .logo-subtext {
      font-size: 0.9rem;
      font-family: 'Inter', sans-serif;
      font-weight: 500;
      color: var(--accent-primary);
      text-transform: uppercase;
      letter-spacing: 1px;
    }

    .header-right {
      display: flex;
      align-items: center;
      gap: 1rem;
    }

    .status-badge {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      padding: 0.4rem 0.8rem;
      border-radius: 9999px;
      font-size: 0.8rem;
      font-weight: 500;
      transition: all 0.3s ease;
    }

    .status-badge.active {
      background: rgba(45, 106, 79, 0.15);
      color: var(--success-color);
      border: 1px solid rgba(45, 106, 79, 0.3);
    }

    .status-badge.offline {
      background: rgba(212, 163, 115, 0.15);
      color: var(--warning-color);
      border: 1px solid rgba(212, 163, 115, 0.3);
    }

    .status-dot {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background-color: currentColor;
      box-shadow: 0 0 8px currentColor;
    }

    .status-badge.active .status-dot {
      animation: pulse-green 2s infinite;
    }

    .status-badge.offline .status-dot {
      animation: pulse-amber 2s infinite;
    }

    .icon-btn {
      background: none;
      border: none;
      color: var(--text-main);
      padding: 0.5rem;
      border-radius: 8px;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      transition: all 0.2s ease;
    }

    .icon-btn:hover {
      background: var(--bg-hover);
      color: var(--accent-primary);
      transform: translateY(-1px);
    }

    .icon {
      width: 20px;
      height: 20px;
    }

    @keyframes sway {
      0% { transform: rotate(-5deg); }
      100% { transform: rotate(5deg); }
    }

    @keyframes pulse-green {
      0% { box-shadow: 0 0 0 0 rgba(45, 106, 79, 0.7); }
      70% { box-shadow: 0 0 0 6px rgba(45, 106, 79, 0); }
      100% { box-shadow: 0 0 0 0 rgba(45, 106, 79, 0); }
    }

    @keyframes pulse-amber {
      0% { box-shadow: 0 0 0 0 rgba(212, 163, 115, 0.7); }
      70% { box-shadow: 0 0 0 6px rgba(212, 163, 115, 0); }
      100% { box-shadow: 0 0 0 0 rgba(212, 163, 115, 0); }
    }

    @media (max-width: 600px) {
      .status-badge .status-label {
        display: none;
      }
      .status-badge {
        padding: 0.4rem;
      }
    }
  `]
})
export class HeaderComponent {
  constructor(
    private themeService: ThemeService,
    private openaiService: OpenaiService
  ) {}

  public isDark(): boolean {
    return this.themeService.isDarkMode();
  }

  public toggleTheme(): void {
    this.themeService.toggleTheme();
  }

  public isAiActive(): boolean {
    return this.openaiService.hasKey();
  }
}
