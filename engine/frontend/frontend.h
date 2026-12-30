// The screens before and between the missions: menus, saved games, the star map.
#pragma once
#include "records/interface.h"
#include "records/menus.h"
#include "records/star_map.h"

extern "C" {
  void open_menu(MenuId number);
  /** Run what the open menu does for Back. */
  void menu_back();
  /** A key or button of the startup page, or of another menu that waits. */
  void run_timed_menu_action();
  /** A key in a menu, `down` or up. */
  void menu_key(i32 key, i32 down);
  void leave_pause_menu();
  void close_star_map_menu();
  /** The screen that comes next, see `Screen`. */
  void set_interface_state_2_3(i8 screen);

  /** Let the player change a text of at most `room` letters. `done` hears whether he has given up. */
  void type_text(wchar_t *text, i32 room, i32 flags, void *done);
  void keep_typed_text();
  void drop_typed_text();
  /** The letter in the low byte. */
  i32 letter_of_key(i32 key, i32 modifiers);

  /** 0 without success. 2: it goes on at the star map. */
  i32 load_game(i32 slot);
  /** 0 without success. */
  u32 save_game(u32 slot);
  void delete_save_levels(u32 slot);
  /** Fill a list with the saved games, to load or to save. */
  void list_saves(MenuList *list, i32 to_load);
  void list_games_to_load(MenuList *list);
  void list_games_to_save(MenuList *list);
  void load_picked_game();
  void pick_game_to_load(MenuList *list, i32 twice);
  void delete_picked_game();
  void pick_place_to_save(MenuList *list);
  void name_typed(i32 given_up);
  void save_picked_game();
  void cancel_name();

  void start_campaign_level(u32 level);
  /** Input, bodies and camera of the star map for one picture, and the start of a level. */
  void step_star_map();
  void step_star_map_menu();
  /** Which button of the panel is under the pointer, and its tooltip. */
  void draw_star_map_panel();
  void click_star_map_panel();
  void aim_star_map_camera();
  void move_star_map_camera();

  /** Give what the player has pressed to two functions, for keys and for buttons. */
  u32 deliver_input_events(void **handlers, u32, u32);
  /** The pointer, x and y in pixels. */
  i32 *pointer_position();
  void find_basic_colors(const u32 *palette, u8 *found);
}
