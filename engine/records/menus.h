// The menus: tables of the original with rows, and lists inside them. The page draws them and says what the pointer
// is on.
#pragma once
#include "records/basics.h"

enum class MenuId : i32 { main = 0, load = 3, save = 14, pause = 16, startup = 20, star_map = 21 };

enum class RowKind : i32 {
  opens_menu = 4,
  button = 5,
  list = 6,
  value_button = 8,
  text_field = 9,
  choice = 10,
  on_off = 11,
  number = 12,
  slider = 13,
};

/** `absent` and `not_chosen` go together, but for the list of places while a name is typed. */
enum class ItemFlag : u32 { absent = 0x1, not_chosen = 0x2, unavailable = 0x3, grey = 0x10, scrolls = 0x80 };

enum class MenuFlag : u32 { left_down = 0x1, right_down = 0x4, clicked = 0x5, mouse_mode = 0x20 };

/** What a key does to the chosen row. */
enum class MenuKey : i32 { none, enter, next, previous };

#pragma pack(push, 1)

/** What a row shows and does. Each kind of row has more fields behind the flags. */
struct MenuItem {
  u32 flags;
  u8 unknown_4[0x40 - 0x4];

  bool has(ItemFlag flag) const { return flags & u32(flag); }
  void set(ItemFlag flag) { flags |= u32(flag); }
  void clear(ItemFlag flag) { flags &= ~u32(flag); }
};
static_assert(sizeof(MenuItem) == 0x40);

struct MenuEntry {
  wchar_t text[256];
  u8 unknown_200[0x208 - 0x200];
  i32 pointed;
  i32 value;  // place of a saved game, or number of a level
  u8 unknown_210[0x214 - 0x210];
};
static_assert(sizeof(MenuEntry) == 0x214);

struct MenuList {
  u32 flags;
  u8 unknown_4[0x1c - 0x4];
  i32 count;
  MenuEntry *entries;
  i32 chosen;
  void *open;  // function, when the menu opens
  void *pick;  // function: gets the list, and whether it was a double click
  u8 unknown_30[0x38 - 0x30];
  i32 shown;  // so many entries fit
  i32 first;  // the entry at the top
  u8 unknown_40[0x58 - 0x40];
  i32 typed;  // the entry whose name is typed

  void set(ItemFlag flag) { flags |= u32(flag); }
  void clear(ItemFlag flag) { flags &= ~u32(flag); }
};
static_assert(sizeof(MenuList) == 0x5c);

struct MenuRow {
  RowKind kind;
  MenuItem *item;
};
static_assert(sizeof(MenuRow) == 0x8);

struct Menu {
  u8 unknown_0[0x4];
  i32 row_count;
  MenuRow *rows;
  void *back;
  i32 chosen;  // row for the keys
  i32 list;    // place in `lists` for the keys, or -1
  i32 list_count;
  i32 *lists;  // rows that are lists
};
static_assert(sizeof(Menu) == 0x20);

#pragma pack(pop)

extern "C" {
  extern Menu menus[22];
  extern MenuId menu;  // the one that is open
  extern u32 menu_flags;
  extern MenuKey menu_key_pressed;
  extern i32 menu_modifiers;  // 1 Shift, 2 Ctrl, 4 Alt
  extern i32 slider_held;
  extern i32 enter_used;  // 1: this Enter has ended a text, so it presses no row

  extern wchar_t *typed_text;  // the text that is typed now, or none
  extern i32 typed_text_room;  // letters
  extern u32 typed_text_flags;

  extern i32 load_list_is_new, save_list_is_new;  // 1 until the list is shown the first time
  extern u8 game_was_picked;                      // nobody reads it
}

inline Menu &menu_of(MenuId number) { return menus[i32(number)]; }
inline MenuItem &item_of(MenuId number, i32 row) { return *menu_of(number).rows[row].item; }
inline void clear(MenuFlag flag) { menu_flags &= ~u32(flag); }
