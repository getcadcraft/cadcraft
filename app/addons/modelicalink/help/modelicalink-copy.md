---
title: OpenModelica link: our copy of OpenModelica
summary: In CadCraft Studio the add-on can download one OpenModelica version from the OpenModelica project, check it and keep it for you, or use one you already have.
section: tasks
order: 3
keywords: OpenModelica, download, update, remove, version, pinned, checksum, Studio, licence, license
---

## Which copy runs

The add-on is tested with one exact OpenModelica version, shown in the palette under **Run on OpenModelica**. In CadCraft Studio you can let the add-on get that version, so you do not have to find and set up OpenModelica yourself, or you can keep using one you already have. If you have both, the setting **When you have both, use** says which runs; our copy is the default.

- **Get OpenModelica** shows how big the download is and which servers it comes from, with a link to the OpenModelica project's license. Press **Download** and Studio asks you once to agree, naming the servers.
- **Update to** appears when a newer version of this add-on carries a newer OpenModelica than the copy you have. The old copy keeps working until the new one is complete and starts.
- **Remove our copy** deletes what the add-on keeps. A copy you set up yourself is not touched.

## What happens to the files

The add-on does not contain OpenModelica and CadCraft does not host it. The files come from the OpenModelica project's own servers; on Linux a few system libraries come from the Ubuntu archive. Each file is compared with a size and a fingerprint (SHA-256) that come with the add-on, before anything is unpacked or run; a file that does not match is thrown away. A stopped or failed download leaves the copy you had working. The files are the project's, under its license, which you can read before you download; this page does not say what that license allows.

## What the computer needs

On Linux, the copy needs a C compiler (clang), make, and the usual system libraries (BLAS, LAPACK, libcurl, libgfortran, libquadmath, libuuid). The palette lists what is missing. It is for 64-bit Linux and 64-bit Windows.

On Windows, the add-on downloads and checks the project's own installer and tells you where it is; you run it, because the installer asks for administrator rights and sets up OpenModelica for the whole computer. Then press **Check OpenModelica**. The newest installer the project publishes for Windows can be an older version than the Linux one.

## Limits

Studio cannot stop the add-on's script from using other internet addresses; it asks you before the download and the add-on's review checks the script. This was tested against a small test server and, on one Linux computer, against the real servers; not in Studio itself and not on Windows. OpenModelica is a project of the Open Source Modelica Consortium; this add-on is not affiliated with or endorsed by it.
