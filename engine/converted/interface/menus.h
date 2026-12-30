// Menus. Rows and what they do come from tables of the original. The interface draws them and says
// which row, and which entry of a list, the pointer is on. Tables with columns are only for the network
#pragma once
#include "common.h"

enum { PAGE = 1, HEADING, LINE, OPENS_MENU, BUTTON, LIST, COLUMNS, VALUE_BUTTON, CHOICE = 10, ON_OFF, SLIDER = 13 };  // menu_row.kind
enum { ABSENT = 1, NOT_CHOSEN = 2, GREY = 0x10, HELD = 0x10 };                       // menu_item.flags
enum { LEFT_DOWN = 1, DOUBLE = 2, RIGHT_DOWN = 4, MOVES = 0x10, MOUSE_MODE = 0x20 };  // menu_flags
enum { ENTER = 1, NEXT, PREVIOUS };                                                  // menu_key_pressed
enum { MAIN_MENU, QUIT_MENU, TUTORIAL_MENU, OPTIONS_MENU = 13, PAUSE_MENU = 16, STARTUP_MENU = 20, STAR_MAP_MENU };
enum { MENU_OPEN = 0x80000000 };  // level_flags_1
enum { LAST_ROW = 0x80000000 };   // ends rows, choices and the menus themselves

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
  case OPENS_MENU: case VALUE_BUTTON: case SLIDER: case 9: case 12: return 1;
  // The original has no grey buttons. The page makes some, for what means nothing in a browser
  case BUTTON: case CHOICE: case ON_OFF: return !(row->item->flags & GREY);
  }
  return 0;
}

SMALL void move_slider(T_menu_item *item, int to)
{
  item->position = to < 0 ? 0 : to > 0x10000 ? 0x10000 : to;
  run_row(item->choice, item);
}

// The end of a text that is typed blinks, 250 milliseconds each way
SMALL void blink_caret(void)
{
  uint32_t now = GetTickCount();
  if (!typed_text || list_caret_time + 250 >= now) return;
  list_caret_time = now;
  list_caret_on = !list_caret_on;
}

// The menu gets its keys back, and who asked for the text is told
SMALL void end_typing(int as_before)
{
  code *done = typed_text_done;
  free_1(typed_text_before);
  clear_typed_text();
  typed_text_flags = 0;
  if (done) done(as_before);
}
