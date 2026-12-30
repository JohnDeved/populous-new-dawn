#include "../interface/menus.h"

enum { SERVICES_MENU = 4, NO_SERVICES = 1, MATCHUP = 4, BACK };

// 0040cf70
/* The page Multiplayer opens: without network services it only says so */
void list_services(T_menu_list *list)
{
  load_level_flags &= ~0x4000000;
  show_rows(SERVICES_MENU, 1 << NO_SERVICES | 1 << MATCHUP | 1 << BACK);
  list->count = 0;
  list->entries = 0;
}
