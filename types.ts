
export interface CinematicPrompt {
  prompt: string;
  translation: string;
  chinesePrompt: string;
  characterName?: string;
}

export interface Character {
  id: string;
  name: string;
  gender: 'male' | 'female';
  isMain: boolean;
  useCameoOutfit: boolean;
  color: string;
  description?: string;
}

export interface Scene {
  id: string;
  description: string; // Vietnamese description
  finalPrompt?: CinematicPrompt;
  loading?: boolean;
  progress?: number;
  characters?: Character[];
}

export interface Episode {
  id: number;
  title: string;
  summary: string;
  duration: number; // Duration in minutes for this specific episode
  scenes: Scene[];
}

export interface Screenplay {
  overallPlot: string;
  intensityLevel: 'storytelling' | 'action-drama' | 'hardcore';
  episodes: Episode[];
}

export interface IdeaSuggestion {
  title: string;
  description: string;
}

export interface ScriptContinuity {
  previousScript: string;
  nextEpisodeIdea?: string;
  duration: number;
  episodeNumber: number;
}

export interface ContinuityResult {
  title: string;
  summary: string;
  scenes: Scene[];
}

export interface VideoAnalysisResult {
  plot: string;
  scenes: {
    id: number;
    description: string;
  }[];
}

export type StoryTheme = 'ceo-reveal' | 'inspirational' | 'emotional-family' | 'comedy' | 'culinary' | 'horror' | 'historical' | 'funny-couple' | 'fried-chicken-shop' | 'copy-video' | 'sales';

export interface StoryIdea {
  theme: StoryTheme;
  content: string;
}

export interface StoryScript {
  title: string;
  summary: string;
  episodes: Episode[];
  globalLocation?: string;
  globalTime?: string;
  noDialogue?: boolean;
}
