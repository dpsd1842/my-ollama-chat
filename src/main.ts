import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './components/chat/chat.config';
import { OllamaChatComponent } from './components/chat/chat.component';

bootstrapApplication(OllamaChatComponent, appConfig)
  .catch((err) => console.error(err));
