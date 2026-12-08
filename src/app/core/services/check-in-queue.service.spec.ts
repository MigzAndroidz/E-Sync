import { TestBed } from '@angular/core/testing';
import { provideIonicAngular } from '@ionic/angular';
import { CheckInQueueService } from './check-in-queue.service';
import { EventService } from './event.service';
import { FeedbackService } from './feedback.service';
import { AppError } from '../data/app-error';

describe('CheckInQueueService', () => {
  let checkIn: ReturnType<typeof vi.fn>;
  let service: CheckInQueueService;

  beforeEach(() => {
    localStorage.clear();
    checkIn = vi.fn();
    TestBed.configureTestingModule({
      providers: [
        provideIonicAngular(),
        { provide: EventService, useValue: { checkIn } },
        { provide: FeedbackService, useValue: { toast: vi.fn(), error: vi.fn() } }
      ]
    });
    service = TestBed.inject(CheckInQueueService);
  });

  it('returns the server result when online', async () => {
    const result = { registration: { id: 'r1' }, alreadyCheckedIn: false };
    checkIn.mockResolvedValue(result);
    await expect(service.checkIn('tok', 'e1', 1000)).resolves.toBe(result);
    expect(service.pending()).toEqual([]);
  });

  it('queues offline scans with their scan time and flushes them later', async () => {
    checkIn.mockRejectedValueOnce(new AppError('offline', 'offline'));
    await expect(service.checkIn('tok', 'e1', 1234)).resolves.toBe('queued');
    expect(service.pending()).toMatchObject([{ token: 'tok', eventId: 'e1', scannedAt: 1234 }]);
    expect(JSON.parse(localStorage.getItem('esync_checkin_queue')!)).toHaveLength(1);

    checkIn.mockResolvedValueOnce({ registration: { id: 'r1' }, alreadyCheckedIn: false });
    await service.flush();
    expect(checkIn).toHaveBeenLastCalledWith('tok', 'e1', 1234);
    expect(service.pending()).toEqual([]);
  });

  it('drops queued scans that fail permanently (e.g. expired) and reports them', async () => {
    checkIn.mockRejectedValueOnce(new AppError('offline', 'offline'));
    await service.checkIn('tok', 'e1', 1);
    checkIn.mockRejectedValueOnce(new AppError('expired-token', 'expired'));
    await service.flush();
    expect(service.pending()).toEqual([]);
    expect(TestBed.inject(FeedbackService).error).toHaveBeenCalled();
  });

  it('rethrows non-network errors instead of queueing', async () => {
    checkIn.mockRejectedValueOnce(new AppError('wrong-event', 'Different event'));
    await expect(service.checkIn('tok', 'e2')).rejects.toMatchObject({ code: 'wrong-event' });
    expect(service.pending()).toEqual([]);
  });
});
