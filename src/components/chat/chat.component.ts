import { Component, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MarkdownComponent } from 'ngx-markdown'; // <-- Add this

interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

@Component({
  selector: 'app-chat',
  standalone: true,
  imports: [CommonModule, FormsModule, MarkdownComponent],
  templateUrl: './chat.component.html',
  styleUrls: ['./chat.component.css']
})
export class OllamaChatComponent {
  // Signals handle the reactive data array and active input field state
  messages = signal<ChatMessage[]>([]);
  userInput = signal<string>('');
  isThinking = signal<boolean>(false);

  async sendMessage() {
    const text = this.userInput().trim();
    if (!text || this.isThinking()) return;

    // 1. Append the user message and flush the input field
    this.messages.update(prev => [...prev, { role: 'user', content: text }]);
    this.userInput.set('');
    this.isThinking.set(true);

    // 2. Add an empty placeholder message for the incoming assistant stream
    this.messages.update(prev => [...prev, { role: 'assistant', content: '' }]);

    try {
      // 3. Make the API POST request to your local loopback address
      const response = await fetch('http://127.0.0.1:11434/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          // model: 'qwen2.5-coder:7b-instruct-q4_K_M',
          model: 'gemma4:e4b',
          messages: [{ role: 'user', content: text }],
          stream: true // Keep true for blistering 190ms response times
        })
      });

      if (!response.body) throw new Error('ReadableStream not supported.');

      const reader = response.body.getReader();
      const decoder = new TextDecoder();

      // 4. Read the incoming chunks from your GPU sequentially
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const chunk = decoder.decode(value, { stream: true });
        const lines = chunk.split('\n');

        for (const line of lines) {
          if (line.trim() !== '') {
            const parsed = JSON.parse(line);
            if (parsed.message?.content) {
              // Append tokens to the last message inside the signal array
              this.messages.update(prev => {
                const updated = [...prev];
                const lastIdx = updated.length - 1;
                updated[lastIdx] = {
                  ...updated[lastIdx],
                  content: updated[lastIdx].content + parsed.message.content
                };
                return updated;
              });
            }
          }
        }
      }
    } catch (error) {
      console.error('Ollama Stream Error:', error);
      this.messages.update(prev => {
        const updated = [...prev];
        updated[updated.length - 1].content = 'Error: Unable to connect to local Ollama server.';
        return updated;
      });
    } finally {
      this.isThinking.set(false);
    }
  }
}
