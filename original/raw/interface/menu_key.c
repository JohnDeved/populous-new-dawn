#include "menus.h"

SMALL void choose_next(T_menu *shown, int step)
{
  int before = shown->chosen;
  do {
    shown->chosen += step;
    if (shown->chosen >= shown->row_count) shown->chosen = 0;
    if (shown->chosen < 0) shown->chosen = shown->row_count - 1;
  } while (!can_be_chosen(&shown->rows[shown->chosen]) && shown->chosen != before);
}

// 0045a500
/* Cursor keys, Enter and Esc in menus */
void menu_key(int key, int down)
{
  T_menu *shown = &menus[menu];
  if (!down || slider_held) return;
  switch (key) {
  case 1: menu_back(); return;
  case 0x1c: case 0x9c: menu_key_pressed = ENTER; break;
  case 0x4b: case 0xcb: menu_key_pressed = PREVIOUS; break;
  case 0x4d: case 0xcd: menu_key_pressed = NEXT; break;
  case 0x48: case 0xc8: case 0x50: case 0xd0:
    if (shown->list == -1) choose_next(shown, key == 0x48 || key == 0xc8 ? -1 : 1);
    break;
  default: return;
  }
  menu_flags &= ~MOUSE_MODE;
}
