// The control panel. `panels` and `buttons` hold what is there now.
#pragma once
#include "records/tribes.h"

enum class PanelPhase : i32 { free, opens, open, closes };

/** `repeats`: again and again while it is down. `works_while_down`: in each frame. press_button also knows 4 and 7. */
enum class ButtonKind : i32 { click = 1, repeats = 2, toggle = 3, tab = 5, works_while_down = 8 };

#pragma pack(push, 1)

/** Places and sizes are in 65536 parts of the screen. */
struct Button {
  i32 id;
  i32 alive;
  i32 enabled;
  i32 pointer_over;
  i32 visible;
  i32 click_sound;
  i32 left_held, right_held;  // 0 when it is not down. One that repeats counts here
  i16 index;
  ButtonKind kind;
  i32 closes_panel;
  u8 toggled;
  void *on_left, *on_right, *on_pointer;  // functions that get the button, or none
  i32 draw_place[2];
  i32 click_place[2];
  i32 size[2];
  i32 picture;
  void *draw;
  u16 tooltip;
  u8 tooltip_format;
  u8 state;
  i32 opens_panel;
  i32 tooltip_when_enabled;
  i32 key;  // what it is for: a spell, a building, a kind of people
  void *refresh;
  i16 panel;
  i16 next;  // on the same panel, 0 after the last one
  u16 help_topic;
};
static_assert(sizeof(Button) == 0x71);

struct Panel {
  i32 id;
  i16 frames;
  void *buttons;
  void *network_buttons;
  i32 x, y;
  i32 width, height;
  void *draw;
  void *opened;
  void *refresh;
  void *unused_function;
  PanelPhase phase;
  i32 visible;
  i16 opened_by;
  i16 index;
  i16 kind;
  i16 first_button;
};
static_assert(sizeof(Panel) == 0x3e);

struct OpenPanel {
  i32 id;
  i16 panel;
};
static_assert(sizeof(OpenPanel) == 0x6);

#pragma pack(pop)

constexpr int most_panels = 11, most_buttons = 257;  // number 0 is none

extern "C" {
  extern Panel panels[most_panels];
  extern Button buttons[most_buttons];
  extern OpenPanel open_panels[most_panels];  // from the lowest to the highest
  extern i32 open_panel_end;                  // behind the last one

  // The pointer, in pixels and in 65536 parts of the screen
  extern i32 hud_pointer_x, hud_pointer_y;
  extern i32 hud_pointer_part_x, hud_pointer_part_y;
  extern i32 pointer_on_panel;
  extern i16 hud_button_under_pointer;
  extern i16 screen_width, screen_height;
  extern u8 pointer_tool;

  extern u8 keys_down[256], keys_up[256];  // by scan code: it has gone down, and come up again
  /** Whom a right click in the panel has shown last, by model and task. The next one goes on behind him. */
  extern ObjectId people_shown_last[person_models][follower_tasks];

  // The buttons of the mouse: whether they are down, for how many frames, and whether that began or ended just now
  extern i32 hud_left_down, hud_right_down;
  extern i32 left_pressed, left_frames, left_released;
  extern i32 right_pressed, right_frames, right_released;

  extern i32 button_to_press;       // id of one that a key or the page presses
  extern i32 button_pressed_by_id;  // it was found in this frame
}
