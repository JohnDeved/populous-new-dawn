#include "saves.h"

// 004c44b0
/* Menu 14: the name is typed. Without `given_up` the game is saved, and the menu before opens */
void name_typed(int given_up)
{
  if (!given_up) {
    T_save_entry *entry = &list_of(SAVE_MENU)->entries[list_of(SAVE_MENU)->typed];
    int i = -1;
    do i++, campaign_record[0x38 + i] = (byte)entry->name[i];
    while (campaign_record[0x38 + i]);
    if (save_game(entry->slot))
      open_menu(level_flags_1 & MENU_OPEN ? PAUSE_MENU : star_map_flags & 0x100 ? STAR_MAP_MENU : 0);
  }
  item_of(SAVE_MENU, 1)->flags &= ~ABSENT;
  item_of(SAVE_MENU, 2)->flags |= ABSENT | NOT_CHOSEN;
  item_of(SAVE_MENU, 3)->flags |= ABSENT | NOT_CHOSEN;
}
