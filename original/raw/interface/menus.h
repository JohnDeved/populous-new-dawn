// Menus. Rows and what they do come from tables of the original. The interface draws them and says
// which row the pointer is on. Not here: lists of saved games and levels, and lines to type into
#pragma once
#include "../original.h"

enum { PAGE = 1, OPENS_MENU = 4, BUTTON = 5, VALUE_BUTTON = 8, CHOICE = 10, ON_OFF = 11, SLIDER = 13 };  // menu_row.kind
enum { ABSENT = 1, NOT_CHOSEN = 2, GREY = 0x10, HELD = 0x10 };                       // menu_item.flags
enum { LEFT_DOWN = 1, DOUBLE = 2, RIGHT_DOWN = 4, MOVES = 0x10, MOUSE_MODE = 0x20 };  // menu_flags
enum { ENTER = 1, NEXT, PREVIOUS };                                                  // menu_key_pressed
enum { OPTIONS_MENU = 13, PAUSE_MENU = 16, STAR_MAP_MENU = 21 };
enum { MENU_OPEN = 0x80000000 };  // level_flags_1

#define SMALL static inline __attribute__((always_inline))

#define EACH_ROW(row, number) \
  for (T_menu_row *row = menus[number].rows; row < &menus[number].rows[menus[number].row_count]; row++)

SMALL T_menu_item *item_of(int number, int row) { return menus[number].rows[row].item; }

SMALL void show_rows(int number, uint64_t rows)
{
  for (int i = 0; i < menus[number].row_count; i++) {
    T_menu_item *item = item_of(number, i);
    if (rows >> i & 1) item->flags &= ~(ABSENT | NOT_CHOSEN);
    else item->flags |= ABSENT | NOT_CHOSEN;
  }
}

// Fields that hold a function in some kinds of rows
SMALL void run_row(int function, T_menu_item *item)
{
  if (function) ((code *)function)(item);
}

SMALL int can_be_chosen(const T_menu_row *row)
{
  if (row->item->flags & (ABSENT | NOT_CHOSEN)) return 0;
  switch (row->kind) {
  case OPENS_MENU: case BUTTON: case VALUE_BUTTON: case SLIDER: case 9: case 12: return 1;
  case CHOICE: case ON_OFF: return !(row->item->flags & GREY);
  }
  return 0;
}

SMALL void move_slider(T_menu_item *item, int to)
{
  item->position = to < 0 ? 0 : to > 0x10000 ? 0x10000 : to;
  run_row(item->choice, item);
}
