import { Consumer, EachMessagePayload, Kafka, logLevel, Producer } from 'kafkajs';
import { env } from '../config/env';
import { nowIso } from '../utils/date';
import { logger } from '../utils/logger';
import { kafkaEventsPublishedTotal } from '../utils/metrics';
import { requestContext } from '../utils/requestContext';

export const KAFKA_TOPICS = {
  ITEM_EVENTS: 'app.item.events',
  USER_EVENTS: 'app.user.events',
} as const;

export type KafkaTopic = (typeof KAFKA_TOPICS)[keyof typeof KAFKA_TOPICS];

export interface DomainEvent<T = unknown> {
  eventType: string;
  timestamp: string;
  correlationId?: string;
  payload: T;
}

export type KafkaMessageHandler = (payload: EachMessagePayload) => Promise<void>;

class KafkaManager {
  private kafka: Kafka | null = null;
  private producer: Producer | null = null;
  private consumer: Consumer | null = null;
  private connected = false;
  private handlers = new Map<string, KafkaMessageHandler>();

  async connect(): Promise<void> {
    if (!env.KAFKA_ENABLED) {
      logger.info('Kafka is disabled via configuration');
      return;
    }

    const brokers = env.KAFKA_BROKERS.split(',')
      .map((b) => b.trim())
      .filter(Boolean);

    this.kafka = new Kafka({
      clientId: env.KAFKA_CLIENT_ID,
      brokers,
      logLevel: logLevel.WARN,
    });

    this.producer = this.kafka.producer({
      allowAutoTopicCreation: true,
    });
    await this.producer.connect();
    this.connected = true;
    logger.info({ brokers }, 'Kafka producer connected');

    if (this.handlers.size > 0) {
      await this.startConsumer();
    }
  }

  registerHandler(topic: KafkaTopic, handler: KafkaMessageHandler): void {
    this.handlers.set(topic, handler);
  }

  private async startConsumer(): Promise<void> {
    if (!this.kafka || this.handlers.size === 0) return;

    this.consumer = this.kafka.consumer({ groupId: env.KAFKA_GROUP_ID });
    await this.consumer.connect();

    for (const topic of this.handlers.keys()) {
      await this.consumer.subscribe({ topic, fromBeginning: false });
    }

    await this.consumer.run({
      eachMessage: async (messagePayload) => {
        const handler = this.handlers.get(messagePayload.topic);
        if (!handler) return;
        try {
          await handler(messagePayload);
        } catch (error) {
          logger.error(
            { err: error, topic: messagePayload.topic, partition: messagePayload.partition },
            'Error handling Kafka message',
          );
        }
      },
    });

    logger.info({ topics: Array.from(this.handlers.keys()) }, 'Kafka consumer started');
  }

  async publish<T>(topic: KafkaTopic, eventType: string, payload: T, key?: string): Promise<void> {
    const correlationId = requestContext.getCorrelationId();
    const event: DomainEvent<T> = {
      eventType,
      timestamp: nowIso(),
      correlationId,
      payload,
    };

    if (!env.KAFKA_ENABLED || !this.producer || !this.connected) {
      logger.debug({ topic, eventType, key }, 'Kafka disabled/disconnected; skipping publish');
      return;
    }

    try {
      await this.producer.send({
        topic,
        messages: [
          {
            key,
            value: JSON.stringify(event),
            headers: {
              ...(correlationId ? { 'x-correlation-id': correlationId } : {}),
              'x-event-type': eventType,
            },
          },
        ],
      });
      kafkaEventsPublishedTotal.inc({ topic, status: 'success' });
      logger.debug({ topic, eventType, key }, 'Kafka event published');
    } catch (error) {
      kafkaEventsPublishedTotal.inc({ topic, status: 'error' });
      logger.error({ err: error, topic, eventType }, 'Failed to publish Kafka event');
    }
  }

  isConnected(): boolean {
    return !env.KAFKA_ENABLED || this.connected;
  }

  async disconnect(): Promise<void> {
    if (this.consumer) {
      await this.consumer.disconnect();
      this.consumer = null;
    }
    if (this.producer) {
      await this.producer.disconnect();
      this.producer = null;
    }
    this.connected = false;
    logger.info('Kafka disconnected');
  }
}

export const kafkaService = new KafkaManager();

export function registerDefaultKafkaHandlers(): void {
  kafkaService.registerHandler(KAFKA_TOPICS.ITEM_EVENTS, async ({ topic, message }) => {
    const rawValue = message.value?.toString('utf-8');
    logger.info({ topic, key: message.key?.toString(), event: rawValue }, 'Consumed item event');
  });

  kafkaService.registerHandler(KAFKA_TOPICS.USER_EVENTS, async ({ topic, message }) => {
    const rawValue = message.value?.toString('utf-8');
    logger.info({ topic, key: message.key?.toString(), event: rawValue }, 'Consumed user event');
  });
}
