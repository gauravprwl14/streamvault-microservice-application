import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';

interface ModerationResult {
  allowed: boolean;
  reason?: string;
  filteredContent?: string;
}

interface BlockedWordEntry {
  word: string;
  isRegex: boolean;
  severity: number;
}

@Injectable()
export class ModerationService implements OnModuleInit {
  private readonly logger = new Logger(ModerationService.name);
  private blockedWords: BlockedWordEntry[] = [];
  private blockedPatterns: RegExp[] = [];

  // Default blocked words (can be overridden from database)
  private readonly defaultBlockedWords: string[] = [
    // Add basic profanity filter words here
    // These would typically be loaded from a database in production
  ];

  constructor(private readonly prisma: PrismaService) {}

  async onModuleInit() {
    await this.loadBlockedWords();
  }

  /**
   * Load blocked words from database
   */
  async loadBlockedWords(): Promise<void> {
    try {
      const dbWords = await this.prisma.blockedWord.findMany();

      this.blockedWords = dbWords.map((w) => ({
        word: w.word.toLowerCase(),
        isRegex: w.isRegex,
        severity: w.severity,
      }));

      // Compile regex patterns
      this.blockedPatterns = this.blockedWords
        .filter((w) => w.isRegex)
        .map((w) => {
          try {
            return new RegExp(w.word, 'gi');
          } catch {
            this.logger.warn(`Invalid regex pattern: ${w.word}`);
            return null;
          }
        })
        .filter((p) => p !== null) as RegExp[];

      this.logger.log(`Loaded ${this.blockedWords.length} blocked words`);
    } catch (error) {
      this.logger.error('Failed to load blocked words:', error);
      // Fall back to default blocked words
      this.blockedWords = this.defaultBlockedWords.map((word) => ({
        word: word.toLowerCase(),
        isRegex: false,
        severity: 1,
      }));
    }
  }

  /**
   * Check a message for moderation issues
   */
  async checkMessage(content: string, streamId: string): Promise<ModerationResult> {
    // Check message length
    const roomSettings = await this.getRoomSettings(streamId);
    if (content.length > roomSettings.maxMessageLength) {
      return {
        allowed: false,
        reason: `Message too long (max ${roomSettings.maxMessageLength} characters)`,
      };
    }

    // Check for blocked words
    const lowerContent = content.toLowerCase();
    let filteredContent = content;
    let hasBlockedContent = false;
    let maxSeverity = 0;

    // Check non-regex blocked words
    for (const blockedWord of this.blockedWords.filter((w) => !w.isRegex)) {
      if (lowerContent.includes(blockedWord.word)) {
        hasBlockedContent = true;
        maxSeverity = Math.max(maxSeverity, blockedWord.severity);

        // Replace blocked word with asterisks
        const regex = new RegExp(this.escapeRegex(blockedWord.word), 'gi');
        filteredContent = filteredContent.replace(regex, '*'.repeat(blockedWord.word.length));
      }
    }

    // Check regex patterns
    for (const pattern of this.blockedPatterns) {
      if (pattern.test(content)) {
        hasBlockedContent = true;
        filteredContent = filteredContent.replace(pattern, (match) => '*'.repeat(match.length));

        const blockedEntry = this.blockedWords.find(
          (w) => w.isRegex && w.word === pattern.source,
        );
        if (blockedEntry) {
          maxSeverity = Math.max(maxSeverity, blockedEntry.severity);
        }
      }
    }

    // Severity handling:
    // 1 = warn/filter (allow with filtered content)
    // 2 = timeout (block message)
    // 3 = ban (block message and flag for ban)
    if (hasBlockedContent) {
      if (maxSeverity >= 2) {
        return {
          allowed: false,
          reason: 'Message contains prohibited content',
        };
      }

      // Severity 1: Allow but filter
      return {
        allowed: true,
        filteredContent,
      };
    }

    // Check for spam patterns
    const spamResult = this.checkSpam(content);
    if (!spamResult.allowed) {
      return spamResult;
    }

    return { allowed: true };
  }

  /**
   * Check for spam patterns
   */
  private checkSpam(content: string): ModerationResult {
    // Check for excessive caps
    const capsRatio = this.getCapsRatio(content);
    if (content.length > 10 && capsRatio > 0.7) {
      return {
        allowed: true,
        filteredContent: content.toLowerCase(),
      };
    }

    // Check for repeated characters
    const repeatedChar = /(.)\1{4,}/g;
    if (repeatedChar.test(content)) {
      return {
        allowed: true,
        filteredContent: content.replace(repeatedChar, (match) => match[0].repeat(3)),
      };
    }

    // Check for excessive emojis (if more than 10)
    const emojiRegex = /[\u{1F300}-\u{1F9FF}]|[\u{2600}-\u{26FF}]|[\u{2700}-\u{27BF}]/gu;
    const emojiCount = (content.match(emojiRegex) || []).length;
    if (emojiCount > 10) {
      return {
        allowed: false,
        reason: 'Too many emojis',
      };
    }

    return { allowed: true };
  }

  /**
   * Get the ratio of uppercase letters in a string
   */
  private getCapsRatio(text: string): number {
    const letters = text.replace(/[^a-zA-Z]/g, '');
    if (letters.length === 0) return 0;

    const caps = letters.replace(/[^A-Z]/g, '');
    return caps.length / letters.length;
  }

  /**
   * Escape special regex characters
   */
  private escapeRegex(string: string): string {
    return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  /**
   * Get room settings
   */
  private async getRoomSettings(streamId: string) {
    let settings = await this.prisma.chatRoomSettings.findUnique({
      where: { streamId },
    });

    if (!settings) {
      // Return defaults
      return {
        maxMessageLength: 500,
        slowModeEnabled: false,
        slowModeInterval: 3,
      };
    }

    return settings;
  }

  /**
   * Add a blocked word
   */
  async addBlockedWord(word: string, isRegex = false, severity = 1): Promise<void> {
    await this.prisma.blockedWord.create({
      data: {
        word: word.toLowerCase(),
        isRegex,
        severity,
      },
    });

    // Reload blocked words
    await this.loadBlockedWords();
  }

  /**
   * Remove a blocked word
   */
  async removeBlockedWord(word: string): Promise<void> {
    await this.prisma.blockedWord.delete({
      where: { word: word.toLowerCase() },
    });

    // Reload blocked words
    await this.loadBlockedWords();
  }

  /**
   * Get all blocked words
   */
  async getBlockedWords(): Promise<BlockedWordEntry[]> {
    return this.blockedWords;
  }
}
