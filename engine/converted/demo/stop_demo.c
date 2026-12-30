#include "demo.h"

// 004b2700
/* End the demo, close its files and free the input */
void stop_demo(void)
{
  close_demo_orders();
  close_demo_camera();
  demo_flags &= ~(LINE_SHOWS | CAMERA_RUNS | ORDERS_RUN | LIST_RUNS | 0xc0);
  clear_demo_view();
  hold_demo_input();
  end_demo_camera();
  demo_flags |= JUST_ENDED;
}
