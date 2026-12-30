#include "demo.h"

// 004b3ed0
/* Start the recorded demo demo_number */
int play_demo(void)
{
  if (!load_demo_state(demo_number) || !open_demo_camera(demo_number)) {
    end_recording();
    return 0;
  }
  demo_flags |= CAMERA_RUNS | ORDERS_RUN;
  hold_demo_input();
  return 1;
}
