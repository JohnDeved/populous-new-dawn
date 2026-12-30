#include "../original.h"

// 00499970
/* Whether the unused mana hint may be shown: levels 6 to 10, not yet shown */

undefined4 mana_hint_allowed(void)

{
  if (((5 < level_number) && (level_number < 0xb)) && ((PART(level_flags,3,1) & 1) == 0)) {
    return 1;
  }
  return 0;
}
