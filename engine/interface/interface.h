// The control panel, messages and what the player points with.
#pragma once
#include "records/panel.h"
#include "records/tribes.h"

extern "C" {
  /** A message as a tab. The answer is its number as an i8, -1 for none. */
  u32 add_message(u8 kind);
  void set_message_tribe(i8 message, i8 tribe);
  /** Where a click on it leads. */
  void set_message_place(i8 message, const MapPoint *point, u16 angle);
  /** Whether the hint about unused mana may be shown: once, in levels 6 to 10. */
  i32 mana_hint_allowed();

  /**
   * One frame of the control panel: refresh every button, find the one under the pointer, and run its clicks. With
   * `button_to_press` it only presses that one, and does not look at the mouse.
   */
  void step_hud();
  /** The button with this id on an open panel, or none. */
  Button *find_button(i32 id);
  /** A button goes down. `held` is its count for this side of the mouse. */
  void press_button(Button *button, i32 *held, void *click);
  /** It comes up again. */
  void release_button(Button *button, i32 *held, void *click);
  void button_tooltip(Button *button);
  /** A right click on a kind of people, or on the Shaman's portrait: the camera goes to the next of them. */
  void visit_follower(Button *button);
  /** The same for those of a model, 0 for any, who do this. With `also_ghosts` to ghosts too. */
  void focus_next_person(i8 model, i8 task, u32 also_ghosts);
  /** 1 opens it, -1 closes it, 0 changes between the two. */
  void toggle_encyclopaedia(i8 how);
  i32 open_panel(i32 panel);
  void close_panel(i32 panel);
  void validate_info_panels();
  void choose_spells_panel(i8 land_shaping);
  void show_spells_tab();
  void disable_buildings_tab();
  void disable_followers_tab();
  void enable_all_tabs();
  void start_reward_flight(Object *reward);

  void set_pointer_tool(i16 tool, Tribe *tribe);
  void set_tribe_command(u8 tribe, u16 command, u32 a, u32 b);
  void unlock_input(u32 owners);
  void begin_result_camera(TribeId tribe);
  /** Room for the topics that the player reads. At the start of the program. */
  void init_help_history();
  /** Let the camera glide to a place. Angle 0xffff keeps its own. */
  void plan_camera_motion(const MapPoint *point, u16 angle);
}
