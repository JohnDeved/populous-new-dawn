#include "demo.h"

SMALL void step_demo_camera(int turn)
{
  if (demo_panel_frames && !--demo_panel_frames) change_display_setting(PANEL, 0, 1);
  while (demo_next_camera.turn != LAST && turn >= demo_next_camera.turn) {
    apply_demo_camera_record();
    if (demo_next_camera.turn != LAST) read_demo_record(demo_camera_file, &demo_next_camera);
  }
  if (demo_next_camera.turn != LAST) return;
  close_demo_camera();
  clear_demo_camera();
  demo_flags &= ~CAMERA_RUNS;
}

// The original compares the checksum before each order with the state, and goes on if it differs
SMALL void step_demo_orders(int turn)
{
  struct __attribute__((packed)) { uint checksum; T_order_packet order; } record;
  DWORD done;
  enum { ORDER = 1 };

  while (demo_next_order.turn != LAST && turn >= demo_next_order.turn) {
    int size = demo_next_order.size;
    if (size && read_file(demo_order_file, &record, size, &done)) demo_next_order.turn = LAST;
    else {
      if (demo_next_order.kind == ORDER) process_tribe_cmd(&game_state.tribes[player_tribe], &record.order);
      read_demo_record(demo_order_file, &demo_next_order);
    }
  }
  if (demo_next_order.turn == LAST) end_recording();
}

// 004b3920
/* Feed recorded orders and camera due this turn */
void step_demo_playback(void)
{
  int turn = game_state.turn;
  if (demo_flags & CAMERA_RUNS) step_demo_camera(turn);
  if (demo_flags & ORDERS_RUN) {
    apply_demo_camera();
    step_demo_orders(turn);
  }
  if (demo_flags & LIST_RUNS && !(demo_flags & ORDERS_RUN) && !play_next_demo()) leave_demo();
}
