import { registerAs } from '@nestjs/config';

export interface RabbitMQConfig {
  url: string;
  exchanges: {
    streamEvents: {
      name: string;
      type: 'direct' | 'fanout' | 'topic' | 'headers';
      options: {
        durable: boolean;
        autoDelete: boolean;
      };
    };
    chatMessages: {
      name: string;
      type: 'direct' | 'fanout' | 'topic' | 'headers';
      options: {
        durable: boolean;
        autoDelete: boolean;
      };
    };
    notifications: {
      name: string;
      type: 'direct' | 'fanout' | 'topic' | 'headers';
      options: {
        durable: boolean;
        autoDelete: boolean;
      };
    };
  };
  queues: {
    streamAnalytics: {
      name: string;
      options: {
        durable: boolean;
        deadLetterExchange?: string;
        messageTtl?: number;
      };
    };
    chatPersistence: {
      name: string;
      options: {
        durable: boolean;
        deadLetterExchange?: string;
      };
    };
    emailNotifications: {
      name: string;
      options: {
        durable: boolean;
        deadLetterExchange?: string;
        messageTtl?: number;
      };
    };
  };
  options: {
    prefetchCount: number;
    isGlobalPrefetch: boolean;
    noAck: boolean;
  };
}

export default registerAs(
  'rabbitmq',
  (): RabbitMQConfig => ({
    url: process.env.RABBITMQ_URL || 'amqp://admin:admin123@rabbitmq:5672',
    exchanges: {
      streamEvents: {
        name: 'stream.events',
        type: 'direct',
        options: {
          durable: true,
          autoDelete: false,
        },
      },
      chatMessages: {
        name: 'chat.messages',
        type: 'fanout',
        options: {
          durable: true,
          autoDelete: false,
        },
      },
      notifications: {
        name: 'notifications',
        type: 'topic',
        options: {
          durable: true,
          autoDelete: false,
        },
      },
    },
    queues: {
      streamAnalytics: {
        name: 'stream_analytics_queue',
        options: {
          durable: true,
          deadLetterExchange: 'dlx',
          messageTtl: 60000,
        },
      },
      chatPersistence: {
        name: 'chat_persistence_queue',
        options: {
          durable: true,
          deadLetterExchange: 'dlx',
        },
      },
      emailNotifications: {
        name: 'email_notifications_queue',
        options: {
          durable: true,
          deadLetterExchange: 'dlx',
          messageTtl: 300000, // 5 minutes
        },
      },
    },
    options: {
      prefetchCount: 10,
      isGlobalPrefetch: false,
      noAck: false,
    },
  }),
);
