import { Component, OnInit, OnDestroy, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

type WidgetTab = 'fertilizer' | 'spacing' | 'weather';
type FarmSeason = 'spring' | 'summer' | 'autumn' | 'winter';

@Component({
  selector: 'app-assistant-widgets',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './assistant-widgets.component.html',
  styleUrl: './assistant-widgets.component.css'
})
export class AssistantWidgetsComponent implements OnInit, OnDestroy {
  // Tab states
  public activeTab = signal<WidgetTab>('weather');

  // Spacing Calculator Model
  public areaValue = 1000;
  public areaUnit = 'sqft'; // sqft, sqm, acres
  public plantSpacing = 12; // inches
  public rowSpacing = 24; // inches
  public seedsRequired = 0;

  // Fertilizer Calculator Model
  public fertArea = 100;
  public fertUnit = 'sqm'; // sqm, sqft
  // Target N-P-K recommendation in grams per square meter (g/m2)
  public targetN = 10;
  public targetP = 6;
  public targetK = 8;
  // Results
  public ureaNeeded = 0;
  public dapNeeded = 0;
  public mopNeeded = 0;

  // Weather Simulator Model
  public currentSeason = signal<FarmSeason>('spring');
  public soilMoisture = signal<number>(48);
  public temperature = signal<number>(21);
  public sunshine = signal<string>('Moderate');
  public isSprinklerActive = signal<boolean>(false);
  public virtualHour = signal<number>(8);
  public virtualMinute = signal<number>(0);
  
  private simulationTimer: any;
  private timeTickTimer: any;

  ngOnInit(): void {
    this.calculateSpacing();
    this.calculateFertilizer();
    this.startSimulators();
  }

  ngOnDestroy(): void {
    if (this.simulationTimer) clearInterval(this.simulationTimer);
    if (this.timeTickTimer) clearInterval(this.timeTickTimer);
  }

  public setTab(tab: WidgetTab): void {
    this.activeTab.set(tab);
  }

  // Spacing Logic
  public calculateSpacing(): void {
    if (this.areaValue <= 0 || this.plantSpacing <= 0 || this.rowSpacing <= 0) {
      this.seedsRequired = 0;
      return;
    }

    let areaInSqInches = 0;
    if (this.areaUnit === 'sqft') {
      areaInSqInches = this.areaValue * 144;
    } else if (this.areaUnit === 'sqm') {
      areaInSqInches = this.areaValue * 1550.003;
    } else if (this.areaUnit === 'acres') {
      areaInSqInches = this.areaValue * 43560 * 144;
    }

    const singlePlantArea = this.plantSpacing * this.rowSpacing;
    this.seedsRequired = Math.round(areaInSqInches / singlePlantArea);
  }

  // Fertilizer Logic
  public calculateFertilizer(): void {
    if (this.fertArea <= 0 || this.targetN < 0 || this.targetP < 0 || this.targetK < 0) {
      this.ureaNeeded = 0;
      this.dapNeeded = 0;
      this.mopNeeded = 0;
      return;
    }

    // Convert area to square meters for calculation
    const areaInSqm = this.fertUnit === 'sqm' ? this.fertArea : this.fertArea * 0.092903;

    // Total Nutrient Needs in grams
    const totalN = this.targetN * areaInSqm;
    const totalP = this.targetP * areaInSqm;
    const totalK = this.targetK * areaInSqm;

    // DAP contains 18% Nitrogen and 46% P2O5 (Phosphorus)
    // DAP needed = totalP / 0.46
    const dap = totalP / 0.46;

    // DAP also supplies Nitrogen: DAP * 0.18
    const nFromDap = dap * 0.18;

    // Remaining Nitrogen needed
    const remainingN = Math.max(0, totalN - nFromDap);

    // Urea contains 46% Nitrogen
    const urea = remainingN / 0.46;

    // MOP (Muriate of Potash) contains 60% K2O (Potassium)
    const mop = totalK / 0.60;

    // Output in grams (rounded) or kg if large
    this.dapNeeded = Math.round(dap);
    this.ureaNeeded = Math.round(urea);
    this.mopNeeded = Math.round(mop);
  }

  // Weather Simulation Logic
  private startSimulators(): void {
    // 1. Virtual Clock tick (1 virtual minute every 200ms)
    this.timeTickTimer = setInterval(() => {
      let min = this.virtualMinute() + 10;
      let hour = this.virtualHour();
      if (min >= 60) {
        min = 0;
        hour = (hour + 1) % 24;
      }
      this.virtualMinute.set(min);
      this.virtualHour.set(hour);

      // Adjust temperature slightly based on hour of day
      const baseTemp = this.getBaseSeasonTemp();
      let tempOffset = -5; // coldest at night
      if (hour >= 6 && hour <= 14) {
        tempOffset = (hour - 6) * 1.5 - 5; // warms up in morning
      } else if (hour > 14 && hour <= 20) {
        tempOffset = 7 - (hour - 14) * 1.2; // cools down in evening
      } else {
        tempOffset = -5 + (hour > 20 ? (24 - hour) * 0.3 : hour * 0.3);
      }
      
      // Floating temperature variance
      this.temperature.set(Math.round(baseTemp + tempOffset + (Math.random() * 2 - 1)));

      // Sunshine rating
      if (hour >= 19 || hour < 6) {
        this.sunshine.set('None (Night)');
      } else if (hour >= 11 && hour <= 15) {
        this.sunshine.set(this.currentSeason() === 'summer' ? 'Scorching / Direct' : 'High / Direct');
      } else {
        this.sunshine.set(this.currentSeason() === 'winter' ? 'Overcast / Soft' : 'Moderate / Indirect');
      }
    }, 1500);

    // 2. Moisture evaporation (decreases soil moisture every 3 seconds)
    this.simulationTimer = setInterval(() => {
      if (this.isSprinklerActive()) {
        // Sprinkler increases moisture
        this.soilMoisture.update(val => Math.min(95, val + 15));
        if (this.soilMoisture() >= 90) {
          this.isSprinklerActive.set(false); // turn off when saturated
        }
      } else {
        // Evaporation rate depends on temperature
        const temp = this.temperature();
        let evap = 0.5;
        if (temp > 30) evap = 1.5;
        else if (temp > 20) evap = 0.8;
        else if (temp < 10) evap = 0.3;

        this.soilMoisture.update(val => Math.max(10, Math.round((val - evap) * 10) / 10));
      }
    }, 4000);
  }

  private getBaseSeasonTemp(): number {
    switch (this.currentSeason()) {
      case 'spring': return 19;
      case 'summer': return 29;
      case 'autumn': return 16;
      case 'winter': return 7;
    }
  }

  public changeSeason(season: any): void {
    const s = season as FarmSeason;
    this.currentSeason.set(s);
    this.temperature.set(this.getBaseSeasonTemp());
  }

  public irrigate(): void {
    this.isSprinklerActive.set(true);
  }

  public getFormattedTime(): string {
    const hr = this.virtualHour().toString().padStart(2, '0');
    const min = this.virtualMinute().toString().padStart(2, '0');
    return `${hr}:${min}`;
  }
}
