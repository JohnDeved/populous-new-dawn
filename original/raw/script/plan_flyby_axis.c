#include "../original.h"

// 0044a070
/* Speed up, cruise and brake values of one flyby axis. The original's processor calculates in
   double precision and rounds only what it stores, which decides the last bit */
void plan_flyby_axis(int distance, int frames, float *track, float *times)
{
  double all = frames, exact = all * _DAT_0058f2fc * _DAT_0058f300;
  float brake_time = exact < _DAT_0058f304 ? 1.0 : exact;
  exact = (double)(distance / frames) / brake_time;
  float speed_up = exact == _DAT_0058f2e8 ? 1.0 : exact;
  float before = track[3], brake, cruise = 0, start_time = 0;
  float extra = (double)before * before / ((double)speed_up * _DAT_0058f308);
  if ((distance < 0 && extra < (double)distance) || (distance > 0 && (double)distance < extra)) {
    // Too fast to stop there: brake all the way
    track[3] = (float)distance / all;
    exact = track[3] / all;
    brake = exact == _DAT_0058f2e8 ? 1.0 : exact;
    brake_time = all;
    speed_up = 0;
  } else {
    exact = brake_time - (double)before / speed_up;
    start_time = exact;
    exact = ((double)distance + extra) / (all - exact - brake_time + brake_time);
    cruise = exact;
    speed_up = (exact - before) / start_time;
    brake = (double)cruise / brake_time;
  }
  track[4] = track[3];
  track[2] = cruise;
  track[0] = speed_up;
  track[1] = brake;
  times[0] = start_time;
  times[1] = all - brake_time;
}
