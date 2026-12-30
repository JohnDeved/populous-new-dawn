#include "menus.h"

#define ROW(n) (1ull << (n))
enum { TO_GAME = 25, GAME, TO_SOUND, SOUND, TO_GRAPHICS, GRAPHICS, TO_DEVICE, DEVICE, BACK };

SMALL uint64_t rows_of_page(int page)
{
  uint64_t rows = ROW(0) | ROW(BACK);
  switch (page) {
  case 1: return rows | ROW(TO_GAME) | ROW(SOUND) | ROW(TO_GRAPHICS) | ROW(7) | ROW(8) | ROW(9) | ROW(10) | ROW(11);
  case 2:
    if (ui_struct && ui_struct->dd_gamma_control && !*(int32_t *)&ui_struct->field_0xd10) rows |= ROW(17) | ROW(18);
    return rows | ROW(TO_GAME) | ROW(TO_SOUND) | ROW(GRAPHICS) | ROW(TO_DEVICE) | ROW(12) | ROW(13) | ROW(14) |
           ROW(16) | ROW(19);
  case 3: return rows | ROW(TO_GAME) | ROW(TO_SOUND) | ROW(TO_GRAPHICS) | ROW(DEVICE) | ROW(20) | ROW(23);
  default: return rows | ROW(GAME) | ROW(TO_SOUND) | ROW(TO_GRAPHICS) | ROW(2) | ROW(3) | ROW(4) | ROW(5) | ROW(6);
  }
}

// 004c4840
/* Show the rows of the chosen options page */
void layout_options_menu(void)
{
  show_rows(OPTIONS_MENU, rows_of_page(item_of(OPTIONS_MENU, 0)->pointed));
  int y = 140;
  EACH_ROW (row, OPTIONS_MENU) {
    T_menu_item *item = row->item;
    if (item->flags & (ABSENT | NOT_CHOSEN)) continue;
    if (row->kind == PAGE) continue;
    int32_t *place = row->kind == 2 ? &item->heading_y : row->kind == SLIDER ? &item->slider_y : &item->y;
    *place = (y << 16) / 480;
    y += 30;
  }
  item_of(OPTIONS_MENU, TO_GAME)->y = 0xe000;
  item_of(OPTIONS_MENU, TO_SOUND)->y = 0xe000;
  item_of(OPTIONS_MENU, TO_GRAPHICS)->y = 0xe000;
  item_of(OPTIONS_MENU, GAME)->heading_y = 0xe000;
  item_of(OPTIONS_MENU, SOUND)->heading_y = 0xe000;
  item_of(OPTIONS_MENU, GRAPHICS)->heading_y = 0xe000;
  item_of(OPTIONS_MENU, TO_DEVICE)->y = 0xd000;
  item_of(OPTIONS_MENU, DEVICE)->heading_y = 0xd000;
  item_of(OPTIONS_MENU, BACK)->y = 0xf2aa;
}
