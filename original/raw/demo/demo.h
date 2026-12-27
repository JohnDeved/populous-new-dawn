// The Rolling Demo: recorded games, one after the other. Each is a state of the game and two files:
// the player's orders, and the camera of each turn. Both hold records with a T_demo_record before each
#pragma once
#include "../interface/common.h"

enum { LINE_SHOWS = 4, CAMERA_RUNS = 8, ORDERS_RUN = 0x10, LIST_RUNS = 0x20, ORDERS_OPEN = 0x300,
       CAMERA_OPEN = 0xc00, JUST_ENDED = 0x4000 };                                 // demo_flags
enum { SLOW_CAMERA = 0x100000, NO_POINTER = 0x80000 };                             // level_flags_1
enum { DEMO_RATE = 2 };                                                            // frame_limiters
enum { FROM_MENU = 2 };                                                            // demo_start
enum { PANEL = 8, PAUSE = 10 };                                               // change_display_setting
enum { DEMO_LOCK = 0x20, TAB = 0xf, F11 = 0x57, LAST = -1, FOR_READING = 0x80000001 };

// Again, because original/build.py gives them another name in their own files
int load_demo_playlist(int list);
int play_demo(void);
void stop_demo(void);

SMALL void close_demo_orders(void)
{
  if (!(demo_flags & ORDERS_OPEN)) return;
  demo_flags &= ~ORDERS_OPEN;
  close_handle(demo_order_file);
}

SMALL void close_demo_camera(void)
{
  if (!(demo_flags & CAMERA_OPEN)) return;
  demo_flags &= ~CAMERA_OPEN;
  close_handle(demo_camera_file);
}

SMALL void read_demo_record(uint32_t file, T_demo_record *record)
{
  DWORD done;
  if (read_file(file, record, sizeof *record, &done)) record->turn = LAST;
}

SMALL void clear_demo_camera(void)
{
  uint8_t *all = (uint8_t *)&demo_camera;
  for (int i = 0; i < sizeof demo_camera; i++) all[i] = 0;
}

// Another state: nothing of the interface from before stays
SMALL void clear_demo_view(void)
{
  clear_level_interface();
  vconfig_index_start = 0;
  apply_view_preset();
  if (draw_mode == 2) toggle_world_view();
  start_camera_spin(0);
  DAT_0089c6a9 = 0x30;
  level_flags_1 |= SLOW_CAMERA;
  clear_demo_camera();
  T_tribe *tribe = &game_state.tribes[player_tribe];
  demo_camera.x = tribe->camera_x;
  demo_camera.y = tribe->camera_y;
  demo_camera.angle = tribe->camera_angle;
  demo_camera.zoom = (int16_t)PART(*tribe, 0x34, 2) << 3;
  change_display_setting(PAUSE, player_tribe, 0);
}

// The player's hands do nothing, and at 14 pictures per second
SMALL void hold_demo_input(void)
{
  if (demo_flags & CAMERA_RUNS) {
    change_display_setting(PANEL, 0, 1);
    level_flags_1 |= NO_POINTER;
    lock_input(DEMO_LOCK);
  } else {
    if (demo_start != FROM_MENU) change_display_setting(PANEL, 0, -1);
    level_flags_1 &= ~NO_POINTER;
    unlock_input(1);
  }
  request_frame_limit(DEMO_RATE);
  keys_down[TAB] = 0;
  keys_up[F11] = 0;
}

SMALL void end_demo_camera(void)
{
  start_camera_spin(0);
  level_flags_1 &= ~SLOW_CAMERA;
  clear_demo_camera();
  end_armageddon(0);
}

// The recorded game is over. The list goes on
SMALL void end_recording(void)
{
  close_demo_orders();
  close_demo_camera();
  demo_flags &= ~(CAMERA_RUNS | ORDERS_RUN | 0xc0);
  end_demo_camera();
}

// All of it is over
SMALL void leave_demo(void)
{
  stop_demo();
  turns_per_second = turns_per_second_before;
  release_frame_limit(DEMO_RATE);
  if (demo_start == FROM_MENU) set_interface_state_2_3(7);
  demo_start = 0;
  load_level_flags &= ~0x4000000;
  clear_outcome();
}

// The next entry of the list that can be played. 0: there is none
SMALL int play_next_demo(void)
{
  enum { STOP = 1, AGAIN, PLAY };
  for (int i = 0; i < demo_list_count; i++) {
    if (++demo_list_place >= demo_list_count) continue;
    T_demo_entry *entry = &demo_list[demo_list_place];
    if (entry->kind == AGAIN) return demo_list_count > 1 && load_demo_playlist(demo_list_number);
    if (entry->kind == PLAY) {
      demo_number = entry->number;
      return play_demo();
    }
    if (entry->kind == STOP) {
      leave_demo();
      return 1;
    }
  }
  return 0;
}

// A key or button while a demo plays
SMALL void end_demo(int down)
{
  if (down && demo_flags & LINE_SHOWS) leave_demo();
}
