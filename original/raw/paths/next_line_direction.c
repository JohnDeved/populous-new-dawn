#include "../original.h"

// 00421ff0
/* Next direction of a line walk */

undefined4 next_line_direction(void)

{
  if (DAT_006513c8 <= DAT_006513d0) {
    DAT_006513d0 = DAT_006513d0 - DAT_006513c8;
    return DAT_006513c4;
  }
  DAT_006513d0 = DAT_006513d0 + DAT_006513cc;
  return DAT_006513c0;
}
