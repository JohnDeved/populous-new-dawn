#include "demo.h"

// 004b36e0
/* Start a playlist at 14 turns per second */
void start_rolling_demo(short list, char start)
{
  if (demo_flags & (LIST_RUNS | 1)) return;
  demo_flags &= ~JUST_ENDED;
  request_frame_limit(DEMO_RATE);
  demo_list_number = list;
  turns_per_second_before = turns_per_second;
  demo_start = start;
  turns_per_second = 14;
  if (load_demo_playlist(list)) demo_flags |= LIST_RUNS | LINE_SHOWS;
  else leave_demo();
}
