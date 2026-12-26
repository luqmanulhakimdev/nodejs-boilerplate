import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NotFoundError } from '../../src/errors/AppError';
import { KAFKA_TOPICS, kafkaService } from '../../src/infrastructure/kafka';
import { redisService } from '../../src/infrastructure/redis';
import { IItemRepository, ItemEntity } from '../../src/modules/items/item.repository';
import { ItemService } from '../../src/modules/items/item.service';

describe('ItemService', () => {
  let mockRepo: IItemRepository;
  let service: ItemService;
  let sampleItem: ItemEntity;

  beforeEach(() => {
    vi.restoreAllMocks();
    sampleItem = {
      id: '22222222-2222-4222-8222-222222222222',
      name: 'Mechanical Keyboard',
      description: 'Tactile switches',
      price: '149.99',
      stock: 15,
      status: 'active',
      created_by: '11111111-1111-4111-8111-111111111111',
      created_at: new Date(),
      updated_at: new Date(),
    };

    mockRepo = {
      findAll: vi.fn(),
      findById: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    };

    service = new ItemService(mockRepo);
  });

  it('lists items with pagination metadata', async () => {
    vi.mocked(mockRepo.findAll).mockResolvedValue({ items: [sampleItem], total: 1 });

    const result = await service.list({ page: 1, limit: 10 });
    expect(result.items).toHaveLength(1);
    expect(result.items[0].price).toBe(149.99);
    expect(result.pagination.total).toBe(1);
  });

  it('returns cached item on cache hit without querying repository', async () => {
    const cachedDto = {
      id: sampleItem.id,
      name: 'Cached Item',
      description: null,
      price: 10,
      stock: 1,
      status: 'active' as const,
      createdBy: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    vi.spyOn(redisService, 'get').mockResolvedValueOnce(cachedDto);

    const item = await service.getById(sampleItem.id);
    expect(item.name).toBe('Cached Item');
    expect(mockRepo.findById).not.toHaveBeenCalled();
  });

  it('creates an item, caches it, and publishes Kafka event', async () => {
    vi.mocked(mockRepo.create).mockResolvedValue(sampleItem);
    const cacheSpy = vi.spyOn(redisService, 'set').mockResolvedValue();
    const kafkaSpy = vi.spyOn(kafkaService, 'publish').mockResolvedValue();

    const created = await service.create(
      {
        name: 'Mechanical Keyboard',
        description: 'Tactile switches',
        price: 149.99,
        stock: 15,
        status: 'active',
      },
      '11111111-1111-4111-8111-111111111111',
    );

    expect(created.id).toBe(sampleItem.id);
    expect(cacheSpy).toHaveBeenCalledWith(`items:${sampleItem.id}`, created, 300);
    expect(kafkaSpy).toHaveBeenCalledWith(
      KAFKA_TOPICS.ITEM_EVENTS,
      'item.created',
      created,
      sampleItem.id,
    );
  });

  it('throws NotFoundError when updating or deleting non-existent item', async () => {
    vi.mocked(mockRepo.update).mockResolvedValue(undefined);
    vi.mocked(mockRepo.delete).mockResolvedValue(false);

    await expect(service.update('missing', { name: 'New' })).rejects.toThrow(NotFoundError);
    await expect(service.remove('missing')).rejects.toThrow(NotFoundError);
  });
});
