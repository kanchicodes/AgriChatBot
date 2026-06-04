import { Injectable, signal } from '@angular/core';
import { Message } from './history.service';

export interface ModelOption {
  id: string;
  name: string;
}

@Injectable({
  providedIn: 'root'
})
export class OpenaiService {
  // Settings Signals
  public apiKey = signal<string>('');
  public selectedModel = signal<string>('gpt-4o-mini');
  public systemPrompt = signal<string>(
    `You are AgriBot, an elite agricultural advisor and agronomy specialist. Your task is to provide expert guidance on soil chemistry, organic and chemical fertilizers, pest diagnosis, plant pathology, irrigation optimization, sustainable cropping systems (like crop rotation and cover cropping), and modern farming technology. 

Style Guidelines:
1. Always format responses using clean, structured Markdown. Use bold headings, bullet points, and numbered lists where appropriate.
2. Be highly practical and scientific. Give specific numbers, ratios, dosages, or schedules.
3. If giving organic alternatives (e.g., neem oil, composting), explain *why* and *how* they work.
4. Keep the tone professional, encouraging, and supportive of the farming community.`
  );

  public models: ModelOption[] = [
    { id: 'gpt-4o-mini', name: 'GPT-4o Mini (Recommended - Fast & Cost-Effective)' },
    { id: 'gpt-4o', name: 'GPT-4o (High Intelligence)' },
    { id: 'o1-mini', name: 'o1 Mini (Reasoning Model for Complex Calculations)' }
  ];

  constructor() {
    this.loadSettings();
  }

  private loadSettings(): void {
    const key = localStorage.getItem('agri-openai-key') || '';
    const model = localStorage.getItem('agri-openai-model') || 'gpt-4o-mini';
    const system = localStorage.getItem('agri-openai-system-prompt');

    this.apiKey.set(key);
    this.selectedModel.set(model);
    if (system) {
      this.systemPrompt.set(system);
    }
  }

  public saveSettings(key: string, model: string, system: string): void {
    localStorage.setItem('agri-openai-key', key);
    localStorage.setItem('agri-openai-model', model);
    localStorage.setItem('agri-openai-system-prompt', system);

    this.apiKey.set(key);
    this.selectedModel.set(model);
    this.systemPrompt.set(system);
  }

  public hasKey(): boolean {
    return this.apiKey().trim().length > 0;
  }

  /**
   * Generates a streaming response for the chatbot.
   * Runs real OpenAI if key is present, otherwise falls back to the smart agronomy mock database.
   */
  public async getResponseStream(
    messages: Message[],
    onChunk: (chunk: string) => void
  ): Promise<void> {
    const key = this.apiKey().trim();
    if (key) {
      await this.callOpenAiStream(messages, key, onChunk);
    } else {
      await this.simulateMockStream(messages, onChunk);
    }
  }

  private async callOpenAiStream(
    messages: Message[],
    key: string,
    onChunk: (chunk: string) => void
  ): Promise<void> {
    const systemMessage = {
      role: 'system',
      content: this.systemPrompt()
    };

    const formattedMessages = [
      systemMessage,
      ...messages.map(m => ({
        role: m.role,
        content: m.content
      }))
    ];

    try {
      const response = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${key}`
        },
        body: JSON.stringify({
          model: this.selectedModel(),
          messages: formattedMessages,
          stream: true,
          temperature: 0.7
        })
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => null);
        const errMsg = errorData?.error?.message || `HTTP error! status: ${response.status}`;
        throw new Error(errMsg);
      }

      const reader = response.body?.getReader();
      if (!reader) {
        throw new Error('Response body stream is unavailable.');
      }

      const decoder = new TextDecoder('utf-8');
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed) continue;
          if (trimmed === 'data: [DONE]') continue;

          if (trimmed.startsWith('data: ')) {
            try {
              const data = JSON.parse(trimmed.slice(6));
              const content = data.choices?.[0]?.delta?.content || '';
              if (content) {
                onChunk(content);
              }
            } catch (err) {
              // Ignore partial JSON parse errors
            }
          }
        }
      }
    } catch (err: any) {
      console.error('OpenAI Stream Error:', err);
      throw err;
    }
  }

  private async simulateMockStream(
    messages: Message[],
    onChunk: (chunk: string) => void
  ): Promise<void> {
    const lastUserQuery = [...messages].reverse().find(m => m.role === 'user')?.content || '';
    const query = lastUserQuery.toLowerCase();

    let responseText = '';

    // Match query keywords for agricultural responses
    if (query.includes('hello') || query.includes('hi ') || query.includes('hey') || query.includes('welcome') || query === 'hi') {
      responseText = `### Welcome to **AgriBot**! 🌾
I am your interactive agricultural assistant, currently running in **Offline Simulation Mode** (no API key configured). 

I can help you simulate discussions on:
1. **Soil & Fertilizer management** (try asking: "how to improve sandy soil" or "NPK ratio for tomatoes")
2. **Pest & Disease solutions** (try asking: "how to treat leaf spot" or "organic pest controls")
3. **Water & Irrigation schedules** (try asking: "best irrigation for crop rotation" or "how to save water")
4. **Crop Rotation cycles** (try asking: "recommend a crop rotation plan")

*To unlock unlimited, real-time AI knowledge powered by GPT-4o, please enter your OpenAI API key in the settings panel on the left.* How can I assist you in the field today?`;
    } else if (query.includes('pest') || query.includes('disease') || query.includes('insect') || query.includes('fung') || query.includes('spot') || query.includes('bug')) {
      responseText = `### 🐛 Diagnosing & Managing Crop Pests and Diseases

For sustainable agriculture, it is best to practice **Integrated Pest Management (IPM)**. Here is an actionable guide to identifying and treating common issues:

#### 1. Common Identification
* **Fungal Diseases (e.g., Early Blight, Leaf Spots):** Characterized by concentric brown circles on older leaves. Occurs in humid, warm conditions.
* **Sucking Pests (e.g., Aphids, Spider Mites):** Cause leaves to curl, yellow, and display sticky "honeydew." Often gather on the undersides of foliage.

#### 2. Treatment Protocols
* **Organic Remedy (Neem Oil Emulsion):**
  * Mix **5ml pure cold-pressed neem oil** and **2ml mild liquid soap** per **1 liter of warm water**.
  * Spray thoroughly on all plant surfaces in the late afternoon to avoid leaf burn from the sun. Repeat every 7-10 days.
* **Cultural Methods:**
  * Prune infected bottom foliage to increase airflow.
  * Avoid overhead sprinkler watering; switch to **drip irrigation** to keep foliage dry.
  * Practice crop rotation to disrupt overwintering soil pathogens.`;
    } else if (query.includes('soil') || query.includes('fertilizer') || query.includes('manure') || query.includes('npk') || query.includes('ph') || query.includes('nitrogen')) {
      responseText = `### 🌱 Soil Health & Fertilizer Guidelines

Optimizing soil health is the key to maximizing harvest yield. The foundational elements are Nitrogen (N), Phosphorus (P), Potassium (K), and pH level.

#### 1. NPK Nutrient Roles
* **Nitrogen (N):** Promotes leafy, vegetative growth. Crucial for lettuce, spinach, and early-stage crops.
* **Phosphorus (P):** Fuels root expansion, flower bud initiation, and seed/fruit setting.
* **Potassium (K):** Enhances general plant vigor, cellular wall thickness, drought tolerance, and disease resistance.

#### 2. Soil pH Benchmarks
Most vegetables and grains thrive in a slightly acidic to neutral pH of **6.0 to 6.8**.
* **Too Acidic (< 5.5):** Apply **agricultural limestone** (Calcium Carbonate) to raise the pH.
* **Too Alkaline (> 7.5):** Apply **elemental sulfur** or peat moss to gradually lower the pH.

#### 3. Enhancing Soil Structure (Organic Method)
* Add **2-3 inches of well-composted organic matter** annually to sandy soil (improves water holding capacity) or clay soil (improves drainage and aeration).
* Integrate **legumes** (clover, peas, vetch) as cover crops to capture and fix atmospheric nitrogen in the soil naturally.`;
    } else if (query.includes('irrigation') || query.includes('water') || query.includes('drip') || query.includes('sprinkler') || query.includes('moisture')) {
      responseText = `### 💧 Irrigation Systems & Water Management

Efficient water management conserves resources and prevents root diseases such as *Phytophthora* root rot.

#### 1. Choose the Right Method
* **Drip Irrigation (Highly Recommended):** Delivers water directly to the plant root zone, reducing evaporation by up to **50%** and preventing weed growth in empty rows.
* **Sprinklers:** Useful for uniform forage crops, but can increase humidity-induced leaf mold in vegetables.
* **Furrow/Flood:** Simple but leads to high water wastage and potential soil erosion.

#### 2. Best Practices for Watering
* **Water Deeply & Less Frequently:** Encourage deep root systems by applying 1-1.5 inches of water once a week, rather than shallow daily watering.
* **Time of Day:** Water in the **early morning (5 AM to 8 AM)**. This reduces evaporation and allows foliage to dry out quickly during the day, mitigating fungal risk.
* **Mulching:** Spread **2-4 inches of organic mulch** (straw, bark chips, shredded leaves) over the root zone to suppress evaporation and maintain cooler soil temperatures.`;
    } else if (query.includes('rotation') || query.includes('cover crop') || query.includes('legume')) {
      responseText = `### 🔄 Designing a 4-Year Crop Rotation Plan

Rotating crop families breaks pest cycles and balances soil nutrient depletion. Here is a classic 4-year cycle:

| Year | Crop Family | Main Benefit | Examples | Fertilizer Strategy |
| :--- | :--- | :--- | :--- | :--- |
| **Year 1** | **Nitrogen Feeders** *(Solanaceous / Brassica)* | Uses heavy nutrients | Tomatoes, Cabbage, Potatoes | Apply heavy compost + balanced NPK |
| **Year 2** | **Root Crops** *(Umbelliferous)* | Extracts deep nutrients | Carrots, Parsnips, Beetroot | Minimal N (excess N causes split roots), high K |
| **Year 3** | **Soil Builders** *(Legumes)* | Fixes Nitrogen in soil | Peas, Beans, Alfalfa | Inoculate with Rhizobia, low chemical N |
| **Year 4** | **Givers & Light Feeders** *(Cucurbits / Alliums)* | Restores soil biome | Zucchini, Onions, Garlic | Light compost dressing |

*Tip: Never plant a crop from the same family in the same soil bed for at least 3 consecutive years.*`;
    } else if (query.includes('tomato') || query.includes('potato') || query.includes('corn') || query.includes('rice') || query.includes('wheat') || query.includes('maize')) {
      responseText = `### 🌾 Standard Crop Guide: Best Practices

Here are specific parameters for successful cultivation:

#### 1. Planting Requirements
* **Tomatoes:** Require **full sun (6-8 hours)**. Plant deep (burying 2/3 of the stem to promote robust root growth). Space plants **18-24 inches apart**.
* **Maize/Corn:** Plant in **blocks** rather than single long rows (to ensure wind pollination). Soil temperature must be at least **15°C (60°F)**.
* **Potatoes:** Require loose, well-draining soil. Hill soil around the stems as they grow to prevent tubers from greening in sunlight.

#### 2. Major Nutrient Profiles
* **Tomatoes:** Calcium is vital. Deficiency leads to **Blossom End Rot** (black leathery bottoms on fruit). Keep soil moisture consistent and supply calcium (crushed eggshells or gypsum).
* **Wheat/Rice:** High nitrogen requirement during the vegetative tillering stage, transitioning to phosphorus and potassium support during grain head formation.`;
    } else {
      responseText = `### 🌾 Expert Agricultural Advisory

Thank you for your query. Here is a summary of standard agricultural best practices to enhance farm productivity and sustainability:

#### 1. Integrated Resource Management
* **Soil Testing:** Conduct a professional soil test every 2-3 years. This prevents fertilizer waste and identifies micronutrient deficiencies (Boron, Zinc, Iron).
* **Biodiversity:** Set up wildflower borders to attract beneficial predatory insects (ladybugs, hoverflies) that naturally consume crop pests.
* **Erosion Control:** Practice contour plowing or plant windbreak hedgerows to protect topsoil from wind and rain runoff.

#### 2. Eco-Friendly Pest Control
* Set up **yellow sticky traps** to monitor insect populations early.
* Use biological controls (e.g., *Bacillus thuringiensis* / Bt for caterpillars).

*Note: For detailed, customized answers addressing your specific farm setup, input your **OpenAI API Key** in the settings panel.* How else can I assist your farming operations?`;
    }

    // Split text into chunks to simulate typing speed
    const words = responseText.split(' ');
    
    // Simulate streaming by outputting a chunk of words every 40-70ms
    for (let i = 0; i < words.length; i++) {
      const isLast = i === words.length - 1;
      const chunk = words[i] + (isLast ? '' : ' ');
      onChunk(chunk);
      
      // Variable speed to look realistic
      const delay = Math.random() * 30 + 20; 
      await new Promise(resolve => setTimeout(resolve, delay));
    }
  }
}
