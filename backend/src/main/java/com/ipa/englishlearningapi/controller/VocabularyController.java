package com.ipa.englishlearningapi.controller;


import com.ipa.englishlearningapi.dto.VocabularyResponse;
import com.ipa.englishlearningapi.service.VocabularyService;

import org.springframework.web.bind.annotation.*;


@RestController
@RequestMapping("/api/vocabulary")
public class VocabularyController {


    private final VocabularyService vocabularyService;


    public VocabularyController(
            VocabularyService vocabularyService
    ){
        this.vocabularyService = vocabularyService;
    }


    @GetMapping("/random")
    public VocabularyResponse random(){

        return vocabularyService.randomWord();

    }

}
