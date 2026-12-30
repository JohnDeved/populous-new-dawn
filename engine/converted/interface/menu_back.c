#include "menus.h"

// 004c3970
/* Run the back function of the menu */
void menu_back(void)
{
  if (menus[menu].back) ((code *)menus[menu].back)();
}
