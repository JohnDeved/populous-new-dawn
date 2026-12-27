// Menus 3 and 14: the lists of saved games, to load and to save
#pragma once
#include "../interface/menus.h"

enum { LOAD_MENU = 3, SAVE_MENU = 14 };
// Each open tab of the browser has a quick save and two automatic ones, see app/saves/saves.ts
enum { OWN_PLACES = 8, QUICK_SAVE, AUTOMATIC_SAVE, OF_ONE_TAB = 3, LAST_PLACE = 20 };
enum { SCROLLS = 0x80 };  // flags of a list

typedef struct {
  wchar_t name[260];
  int pointed;
  int slot;
  int unused;
} T_save_entry;

typedef struct {
  uint32_t flags;
  uint8_t place[24];
  int count;
  T_save_entry *entries;
  int chosen;
  uint8_t box[16];
  int shown;  // rows that the box has room for
  int first;
  uint8_t arrows[24];
  int typed;  // entry whose name is typed
} T_save_list;

SMALL T_save_list *list_of(int number) { return (T_save_list *)item_of(number, 1); }

SMALL int chosen_slot(int number)
{
  T_save_list *list = list_of(number);
  return list->entries[list->chosen].slot;
}

SMALL void path_of_record(char *path, int slot)
{
  char folder[272];
  get_global_file_path(folder, &DAT_005999ec, 0);
  _sprintf(path, s__s__s_02d__s_0059c1b4, folder, s_SAVGAM_0059c1d0, slot, &DAT_00599830);
}

void list_saves(T_save_list *list, int to_load);
void list_games_to_load(T_save_list *list);
void load_picked_game(void);
