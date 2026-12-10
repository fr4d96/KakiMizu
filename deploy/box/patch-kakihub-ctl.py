#!/usr/bin/env python3
"""One-off: teach /usr/local/sbin/kakihub-ctl about KakiMizu updates (applied 2026-12-10).
Run on the box against the backup kakihub-ctl.bak-20261210-mizu; writes kakihub-ctl."""
SRC = "/usr/local/sbin/kakihub-ctl.bak-20261210-mizu"
DST = "/usr/local/sbin/kakihub-ctl"
s = open(SRC).read()


def rep(a, b):
    global s
    assert s.count(a) == 1, a
    s = s.replace(a, b)


rep(
    "#   kakinotes : GitHub release -> ghcr.io/fr4d96/kakinotes:<sha> (kakinotes-update.service; image built by GitHub)\n",
    "#   kakinotes : GitHub release -> ghcr.io/fr4d96/kakinotes:<sha> (kakinotes-update.service; image built by GitHub)\n"
    "#   mizu      : build staged from the Mac (deploy.sh) -> kakimizu:<tag> (mizu-update.service; /opt/mizu/staged)\n",
)
rep('UPD_APPS="kakibudget kakinotes"', 'UPD_APPS="kakibudget kakinotes mizu"')
rep(
    "    kakinotes)  SVC=kakinotes-install.service; TMR=kakinotes-update.timer ;;  # installs run in the background (heat guard)\n",
    "    kakinotes)  SVC=kakinotes-install.service; TMR=kakinotes-update.timer ;;  # installs run in the background (heat guard)\n"
    '    mizu)       SVC=mizu-update.service; TMR=mizu-update.timer ;;  # no timer; "github" = the build staged from the Mac\n',
)
rep(
    """      case $inst in active|activating) phase=$(head -c 20 /root/kakinotes-guard/status 2>/dev/null) ;; *) inst="" ;; esac ;;
  esac""",
    r"""      case $inst in active|activating) phase=$(head -c 20 /root/kakinotes-guard/status 2>/dev/null) ;; *) inst="" ;; esac ;;
    mizu)
      # No GitHub: the Mac uploads a ready image and writes /opt/mizu/staged ("tag<TAB>short<TAB>subject<TAB>time").
      live=$(sed -n 's/^MIZU_TAG=//p' /opt/mizu/.env 2>/dev/null)
      gh=$(cut -f1 /opt/mizu/staged 2>/dev/null)
      fetched=$(stat -c %Y /opt/mizu/staged 2>/dev/null || echo 0)
      [ -n "$gh" ] && ghLog=$(awk -F'\t' -v t="$gh" '$1==t{print $2"\t"$3"\t"$4}' /opt/mizu/builds.tsv 2>/dev/null | tail -n 1)
      [ -n "$live" ] && liveLog=$(awk -F'\t' -v t="$live" '$1==t{print $2"\t"$3"\t"$4}' /opt/mizu/builds.tsv 2>/dev/null | tail -n 1) ;;
  esac""",
)
open(DST, "w").write(s)
print("patched")
