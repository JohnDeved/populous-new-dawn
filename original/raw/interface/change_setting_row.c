#include "../original.h"

/* A row of the settings table */
typedef struct __attribute__((packed)) {
  byte kind;                  // 1 on or off, 2 a number
  int lowest, highest;
  int unused[2];
  int step;
  short title, text_on, text_off;
  uint bits;                  // of a switch that is a part of a u32
  byte storage;               // 0 u8, 1 u16, 2 u32, 3 bits of a u32
  byte *as_byte;
  ushort *as_short;
  uint *as_int;
  uint flags;                 // 1: only for the player who asked
  code *changed;
} T_setting_row;
_Static_assert(sizeof(T_setting_row) == 0x34, "setting row");

#define setting_rows ((T_setting_row *)&DAT_005a8ab8)

// 00443520
/* Packet 0x17: show a row of the settings table, or change it by some steps */

void change_setting_row(int packet,int tribe)

{
  T_setting_row *row;
  int player;
  int steps;
  bool on;
  uint number;
  wchar_t text [64];
  wchar_t line [96];

  player = (tribe + -0x89d1c8) / 0xc65;
  steps = ((T_order_packet *)packet)->arg2;
  row = setting_rows + ((T_order_packet *)packet)->arg1;
  if (((row->flags & 1) != 0) && (player_tribe != player)) {
    return;
  }
  if (row->kind == 1) {
    if (row->storage == 0) {
      if (steps != 0) {
        *row->as_byte = *row->as_byte == 0;
      }
      on = *row->as_byte != 0;
      _wcscpy(text,(wchar_t *)(&texts)[on ? row->text_on : row->text_off]);
    }
    else if (row->storage == 3) {
      if (steps != 0) {
        *row->as_int = *row->as_int ^ row->bits;
      }
      on = (*row->as_int & row->bits) != 0;
      _wcscpy(text,(wchar_t *)(&texts)[on ? row->text_on : row->text_off]);
    }
  }
  else if (row->kind == 2) {
    number = 0;
    if (row->storage == 0) {
      number = *row->as_byte;
    }
    else if (row->storage == 1) {
      number = *row->as_short;
    }
    else if (row->storage == 2) {
      number = *row->as_int;
    }
    if (steps != 0) {
      number = number + row->step * steps;
      if ((int)number < row->lowest) {
        number = row->lowest;
      }
      if (row->highest < (int)number) {
        number = row->highest;
      }
    }
    _swprintf(text,(wchar_t *)&DAT_0059cd00,number);
    if (row->storage == 0) {
      *row->as_byte = number;
    }
    else if (row->storage == 1) {
      *row->as_short = number;
    }
    else if (row->storage == 2) {
      *row->as_int = number;
    }
  }
  _swprintf(line,u__d___s____s_0059cce8,((T_order_packet *)packet)->arg1 + 1,(&texts)[row->title],text);
  show_status_text(line,0x10,(char)player,0);
  if ((steps != 0) && (row->changed != (code *)0x0)) {
    (*row->changed)(row);
  }
}
