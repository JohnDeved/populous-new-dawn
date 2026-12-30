#include "../interface/menus.h"

// 004c3a00
/* Entries of the list of single levels. The original also has lists for the network */
void fill_level_list(T_menu_list *list, int tribes)
{
  list->count = 0;
  for (int i = 0; i < levels_found; i++) list->count += levels_single[i] && levels_numbers[i] < 79;
  if (!levels_to_list) free_1(list->entries);
  levels_to_list = 0;
  T_menu_entry *entry = list->entries = malloc_1(list->count * sizeof(T_menu_entry));
  level_number = -1;
  for (int i = 0; i < levels_found; i++) {
    if (!levels_single[i] || levels_numbers[i] >= 79) continue;
    if (level_number == -1) level_number = levels_numbers[i];
    level_title(entry->text, i, 0);
    entry->value = levels_numbers[i];
    entry++;
  }
}
