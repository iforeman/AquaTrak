-- FishBase Rebuild: the app around fishbase-rebuild.sh, built by "fishbase-rebuild.sh install-app" into the
-- repo's Code/tools. Everything it needs (script, docs, icon) is inside the app.
-- On every launch: set up ~/fishbase and its Docs, show the guide if unread (blocking), find the repo, install
-- missing prerequisites (blocking), then check for a newer release and every other reason to rebuild.
-- Blocking: the guide, the prerequisites, the rebuild check, the order-of-work confirmation.
-- Persistent: a Help button on every window with choices.

property appTitle : "FishBase Rebuild"
property repoEnv : ""

on cmd(args)
	return do shell script repoEnv & quoted form of POSIX path of (path to resource "fishbase-rebuild.sh") & " " & args
end cmd

-- the docs are unpacked into ~/fishbase/Docs on every launch: a file:// link keeps "#section" anchors working
on openDoc(docName)
	do shell script "open " & quoted form of ("file://" & POSIX path of (path to home folder) & "fishbase/Docs/" & docName)
end openDoc

on showHelp()
	set picked to choose from list {"Infographic: the whole job on one page", "Quick help: what to do now", "Manual: everything, in detail"} with title appTitle with prompt "Help is always here. What would you like to open?" default items {"Quick help: what to do now"} OK button name "Open" cancel button name "Back"
	if picked is false then return
	set p to item 1 of picked
	if p starts with "Infographic" then
		openDoc("infographic.html")
	else if p starts with "Quick help" then
		openDoc("help.html")
	else
		openDoc("manual.html")
	end if
end showHelp

-- a window with Help… that comes back to itself; returns the button pressed
on askUser(msg, btns, defaultBtn, isCaution)
	repeat
		if isCaution then
			set b to button returned of (display dialog msg buttons btns default button defaultBtn with title appTitle with icon caution)
		else
			set b to button returned of (display dialog msg buttons btns default button defaultBtn with title appTitle)
		end if
		if b is not "Help…" then return b
		showHelp()
	end repeat
end askUser

on run
	try
		-- 1. ~/fishbase and its Docs, every launch
		cmd("setup")

		-- 2. BLOCKING, first run: read the guide
		if cmd("guide") is "no" then
			openDoc("infographic.html")
			repeat
				set b to button returned of (display dialog "Before you use FishBase Rebuild, read the guide now open in your browser." & return & return & "It explains what this app changes in AquaTrak, when it needs to run, and the order to follow. This window stays until you confirm." buttons {"Open the manual", "Quit", "I've read it"} default button "I've read it" with title appTitle with icon caution)
				if b is "Quit" then return
				if b is "Open the manual" then
					openDoc("manual.html")
				else
					exit repeat
				end if
			end repeat
			cmd("guide seen")
		end if

		-- 3. The AquaTrak repo: found from where this app sits (<repo>/Code/tools), else saved, else ask
		set repoPath to cmd("repo " & quoted form of POSIX path of (path to me))
		repeat while repoPath is ""
			set b to askUser("FishBase Rebuild works on the AquaTrak source (the repo). It couldn't find it from where the app is." & return & return & "Choose the repo's top folder, the one that holds Code/ and Support/.", {"Help…", "Quit", "Choose…"}, "Choose…", true)
			if b is "Quit" then return
			try
				set repoPath to cmd("set-repo " & quoted form of POSIX path of (choose folder with prompt "The AquaTrak repo's top folder:"))
			on error e number n
				if n is not -128 then display alert "That isn't the AquaTrak repo" message e as warning
			end try
		end repeat
		set repoEnv to "AQUATRAK_REPO=" & quoted form of repoPath & " "

		-- 4. BLOCKING: prerequisites, installed for you
		set missingTools to cmd("missing")
		if missingTools contains "homebrew" then
			set b to askUser("Homebrew isn't installed. FishBase Rebuild uses it to install DuckDB, Node, Python and Git." & return & return & "Install it in Terminal (it asks for your Mac password), then open FishBase Rebuild again.", {"Help…", "Quit", "Open installer in Terminal"}, "Open installer in Terminal", true)
			if b is "Open installer in Terminal" then
				tell application "Terminal"
					activate
					do script "/bin/bash -c \"$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)\""
				end tell
			end if
			return
		end if
		if missingTools is not "" then
			set nice to do shell script "echo " & quoted form of missingTools & " | sed 's/npm-packages/AquaTrak’s npm packages/' | paste -sd ',' - | sed 's/,/, /g'"
			set b to askUser("These prerequisites are missing and will be installed now:" & return & return & nice & return & return & "This uses Homebrew and npm and can take a few minutes.", {"Help…", "Quit", "Install"}, "Install", true)
			if b is "Quit" then return
			set progress total steps to 1
			set progress description to "Installing prerequisites"
			set progress additional description to nice
			set progress completed steps to 0
			cmd("install")
			set progress completed steps to 1
		end if

		-- 5. Check for a newer release first, then every other reason to rebuild
		set progress description to "Checking FishBase for a newer release…"
		set progress additional description to ""
		set info to cmd("status")
		set reasons to cmd("reasons")
		set newest to cmd("newest")
		if newest is "" then
			askUser(info & return & return & "FishBase Rebuild needs the internet to check and download releases.", {"Help…", "Close"}, "Close", false)
			return
		end if
		if reasons contains "first-download:" then
			set goLabel to "Download and build"
			set stepTwo to "downloads FishBase " & newest & " for the first time (about 40 MB), builds the hardness data"
		else if reasons contains "update:" then
			set goLabel to "Update to " & newest
			set stepTwo to "downloads FishBase " & newest & ", rebuilds the hardness data"
		else if reasons is not "" then
			set goLabel to "Rebuild"
			set stepTwo to "rebuilds the hardness data from FishBase " & newest
		else
			set goLabel to "Rebuild anyway"
			set stepTwo to "rebuilds the hardness data from FishBase " & newest
		end if
		set b to askUser(info, {"Help…", "Close", goLabel}, "Close", false)
		if b is "Close" then return

		-- 6. BLOCKING: everything a rebuild needs right now
		set problems to cmd("check")
		if problems is not "OK" then
			set b to button returned of (display alert "Can't rebuild yet" message "Fix these first, then open the app again:" & return & return & problems buttons {"Open help", "OK"} default button "OK" as critical)
			if b is "Open help" then openDoc("help.html#blocked")
			return
		end if

		-- 7. BLOCKING: confirm the order of work
		set b to askUser("The order of work:" & return & return & "1. Your earlier rebuild is committed (checked: it is)." & return & "2. This app " & stepTwo & " and runs the Aquadex tests and the range check." & return & "3. You review the changes it lists." & return & "4. You commit and sync them in the repo." & return & "5. You rebuild AquaTrak, which then shows the new ranges." & return & return & "Nothing is committed by this app. Continue?", {"Help…", "Cancel", "Rebuild"}, "Rebuild", true)
		if b is "Cancel" then return
	on error e number n
		if n is -128 then return
		set b to button returned of (display alert appTitle message e & return & return & "The log is ~/fishbase/rebuild.log." buttons {"Open help", "OK"} default button "OK" as critical)
		if b is "Open help" then openDoc("help.html#failed")
		return
	end try

	-- 8. The work, with a progress window
	set progress total steps to 2
	set progress description to "Rebuilding AquaTrak's hardness data"
	try
		set progress additional description to "Downloading FishBase " & newest & " (skipped if it's already here)…"
		set progress completed steps to 0
		cmd("download " & newest)
		set progress additional description to "Rebuilding, then running the Aquadex tests and the range check (about a minute)…"
		set progress completed steps to 1
		set summary to cmd("build " & newest)
		set progress completed steps to 2
	on error e
		set b to button returned of (display alert "Rebuild failed" message e & return & return & "The log is ~/fishbase/rebuild.log." buttons {"Open help", "OK"} default button "OK" as critical)
		if b is "Open help" then openDoc("help.html#failed")
		return
	end try

	-- 9. What to do next, with Help still present
	repeat
		set b to askUser(summary, {"Help…", "All changes", "Done"}, "Done", false)
		if b is "Done" then exit repeat
		do shell script "open -e " & quoted form of (POSIX path of (path to home folder) & "fishbase/last-changes.txt")
	end repeat
end run
